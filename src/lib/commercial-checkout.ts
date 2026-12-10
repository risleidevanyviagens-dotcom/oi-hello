import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "../integrations/supabase/auth-middleware";

// Checkout comercial: cria (ou retoma) a assinatura do plano básico no
// Mercado Pago Assinaturas. O preço e o plano vêm do banco (confiável); o
// cliente só escolhe qual plano. A liberação do acesso acontece SÓ quando o
// webhook confirma o pagamento — aqui só se cria o pedido e a linha
// "pending" da assinatura.

const startSubscriptionInput = z.object({ planId: z.string().regex(/^[a-z0-9-]{1,64}$/) }).strict();

function emailFromClaims(claims: unknown): string | null {
  if (typeof claims === "object" && claims !== null && "email" in claims) {
    const email = (claims as { email?: unknown }).email;
    return typeof email === "string" && email.includes("@") ? email : null;
  }
  return null;
}

async function resolveSubscriberEmail(
  claims: unknown,
  userId: string,
  getUserById: (id: string) => Promise<{
    data: { user: { email?: string | null } | null };
  }>,
): Promise<string> {
  const fromClaims = emailFromClaims(claims);
  if (fromClaims) return fromClaims;
  const { data } = await getUserById(userId);
  if (!data.user?.email)
    throw Error("Não foi possível identificar seu e-mail. Saia e entre novamente.");
  return data.user.email;
}

export const startSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => startSubscriptionInput.parse(input))
  .handler(async ({ context, data }) => {
    const { configuredPaymentProvider } = await import("./payments.server");
    const { buildCheckoutReference, decideExistingSubscription } =
      await import("./commercial-checkout.server");
    const { supabaseAdmin } = await import("../integrations/supabase/client.server");
    const provider = configuredPaymentProvider();
    if (!provider) throw Error("Pagamento indisponível no momento. Tente novamente mais tarde.");
    const email = await resolveSubscriberEmail(context.claims, context.userId, (id) =>
      supabaseAdmin.auth.admin.getUserById(id),
    );

    const { data: plan, error: planError } = await supabaseAdmin
      .from("commercial_plans")
      .select("id,name,enabled")
      .eq("id", data.planId)
      .eq("enabled", true)
      .maybeSingle();
    if (planError || !plan) throw Error("Plano indisponível.");
    const { data: price, error: priceError } = await supabaseAdmin
      .from("commercial_plan_prices")
      .select("id,amount_cents,currency,billing_interval")
      .eq("plan_id", plan.id)
      .eq("billing_interval", "monthly")
      .eq("currency", "BRL")
      .eq("enabled", true)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (priceError || !price) throw Error("Preço do plano indisponível.");

    const { data: existing, error: existingError } = await supabaseAdmin
      .from("commercial_subscriptions")
      .select("id,status,period_end,provider_subscription_id,cancel_at_period_end")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (existingError) throw Error("Não foi possível consultar sua assinatura.");

    const decision = await decideExistingSubscription(
      existing,
      Date.now(),
      (externalId) => provider.getCheckoutUrl?.(externalId) ?? Promise.resolve(null),
    );
    if (decision.action === "blocked") throw Error("Você já tem uma assinatura ativa.");
    if (decision.action === "resume")
      return { checkoutUrl: decision.checkoutUrl, resumed: true } as const;
    if (decision.action === "waiting") return { waiting: true } as const;

    const reference = buildCheckoutReference(context.userId);
    const checkout = await provider.createCheckout(
      {
        reference,
        userId: context.userId,
        planId: plan.id,
        amountCents: price.amount_cents,
        currency: "BRL",
        method: "card",
        interval: "monthly",
        payerEmail: email,
      },
      reference,
    );
    const { data: inserted, error: insertError } = await supabaseAdmin
      .from("commercial_subscriptions")
      .insert({
        user_id: context.userId,
        plan_id: plan.id,
        price_id: price.id,
        billing_interval: "monthly",
        currency: "BRL",
        contracted_amount_cents: price.amount_cents,
        status: "pending",
        period_start: null,
        period_end: null,
        cancel_at_period_end: false,
        provider: "mercado-pago",
        provider_subscription_id: checkout.externalId,
      })
      .select("id")
      .single();
    if (insertError || !inserted)
      throw Error("Não foi possível registrar sua assinatura. Tente novamente.");
    await supabaseAdmin.from("commercial_subscription_events").insert({
      subscription_id: inserted.id,
      event_type: "subscription.created",
      details: { reference, provider_subscription_id: checkout.externalId },
      actor_id: context.userId,
    });
    return { checkoutUrl: checkout.url, resumed: false } as const;
  });

// Sincronização por demanda: consulta o estado atual da assinatura no
// Mercado Pago e aplica o evento no livro-caixa, quando houver algo a
// aplicar. Nunca lança exceção: qualquer falha (provedor, API, banco)
// devolve "unavailable" e a Minha Conta continua mostrando "Aguardando
// confirmação". O evento aplicado vem da busca na API (o `signatureVerified`
// é false porque não houve HMAC — a confiança vem do recurso buscado).
export const syncSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { configuredPaymentProvider } = await import("./payments.server");
    const { commercialLedger } = await import("./commercial-ledger.server");
    const { decideSyncSubscription } = await import("./commercial-checkout.server");
    const { supabaseAdmin } = await import("../integrations/supabase/client.server");
    try {
      const { data: existing, error } = await supabaseAdmin
        .from("commercial_subscriptions")
        .select("id,status,period_end,provider_subscription_id,cancel_at_period_end")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) return { synced: false, reason: "unavailable" } as const;
      const decision = decideSyncSubscription(existing);
      if (decision.action === "no-subscription")
        return { synced: false, reason: "no-subscription" } as const;
      if (decision.action === "already-active")
        return { synced: false, reason: "already-active" } as const;
      if (decision.action === "no-provider-subscription")
        return { synced: false, reason: "no-provider-subscription" } as const;
      const externalId = existing?.provider_subscription_id;
      if (!externalId) return { synced: false, reason: "no-provider-subscription" } as const;
      const provider = configuredPaymentProvider();
      if (!provider || !provider.fetchSubscriptionEvent)
        return { synced: false, reason: "unavailable" } as const;
      const event = await provider.fetchSubscriptionEvent(externalId);
      if (!event) return { synced: false, reason: "waiting" } as const;
      const result = await commercialLedger.applyVerifiedEvent(provider.id, event, {
        signatureVerified: false,
      });
      return { synced: true, result } as const;
    } catch {
      return { synced: false, reason: "unavailable" } as const;
    }
  });

// Cancela ao fim do período: o acesso pago é preservado até period_end. O
// cancelamento é feito primeiro no Mercado Pago (para não continuar cobrando)
// e só depois marcado aqui; se o provedor falhar, nada é marcado.
export const cancelSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { configuredPaymentProvider } = await import("./payments.server");
    const { supabaseAdmin } = await import("../integrations/supabase/client.server");
    const { data: existing, error } = await supabaseAdmin
      .from("commercial_subscriptions")
      .select("id,status,period_end,provider_subscription_id,cancel_at_period_end")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !existing) throw Error("Você não tem uma assinatura para cancelar.");
    if (existing.cancel_at_period_end)
      return { alreadyCancelled: true, periodEnd: existing.period_end } as const;
    const provider = configuredPaymentProvider();
    if (existing.provider_subscription_id) {
      if (!provider) throw Error("Pagamento indisponível no momento. Tente novamente mais tarde.");
      await provider.cancelSubscription(existing.provider_subscription_id, `cancel-${existing.id}`);
    }
    const { error: updateError } = await supabaseAdmin
      .from("commercial_subscriptions")
      .update({ cancel_at_period_end: true })
      .eq("id", existing.id);
    if (updateError) throw Error("Não foi possível registrar o cancelamento.");
    await supabaseAdmin.from("commercial_subscription_events").insert({
      subscription_id: existing.id,
      event_type: "subscription.cancelled",
      details: {
        actor: "user",
        provider_subscription_id: existing.provider_subscription_id,
      },
      actor_id: context.userId,
    });
    return { cancelled: true, periodEnd: existing.period_end } as const;
  });
