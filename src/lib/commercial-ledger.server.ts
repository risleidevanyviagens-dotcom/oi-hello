import type { PaymentEvent, PaymentLedger } from "./payments.server";
import type { Database, Json } from "../integrations/supabase/types";

export type LedgerApplyResult = Awaited<ReturnType<PaymentLedger["applyVerifiedEvent"]>>;

// Livro-caixa comercial: aplica eventos de pagamento já verificados (assinatura
// HMAC conferida, ou recurso buscado na API quando não há segredo de webhook)
// às tabelas comerciais, com dedupe e retomada.
//
// O webhook do Mercado Pago pode entregar a mesma notificação mais de uma vez
// (retentativas) e o processamento pode cair no meio do caminho. Por isso cada
// evento é registrado primeiro em `commercial_payment_webhook_events` com
// processing_status "received": se a mesma notificação chegar de novo e já
// estiver com processed_at preenchido, o resultado é "duplicate" sem tocar em
// nada; se estiver como "received", o processamento retoma do ponto em que
// parou (inserção de pagamento e atualização de assinatura são idempotentes).
//
// Limite conhecido: o Supabase JS não abre uma transação única no banco (não
// há driver `pg` no Worker); a retomada acima é a aproximação segura. O
// endurecimento com índice único em (provider, provider_event_id) e
// (provider, provider_payment_id) — e/ou um procedimento no banco — precisa de
// autorização separada para mudança no banco e fica como passo futuro.

const PROVIDER = "mercado-pago";

type SubscriptionRow = Database["public"]["Tables"]["commercial_subscriptions"]["Row"];
type PaymentRow = Database["public"]["Tables"]["commercial_payments"]["Row"];
type WebhookEventRow = Database["public"]["Tables"]["commercial_payment_webhook_events"]["Row"];

type SubscriptionPatch = Database["public"]["Tables"]["commercial_subscriptions"]["Update"];
type PaymentPatch = Database["public"]["Tables"]["commercial_payments"]["Update"];
type WebhookEventPatch =
  Database["public"]["Tables"]["commercial_payment_webhook_events"]["Update"];

export interface LedgerStore {
  findWebhookEvent(provider: string, providerEventId: string): Promise<WebhookEventRow | null>;
  insertWebhookEvent(
    row: Database["public"]["Tables"]["commercial_payment_webhook_events"]["Insert"],
  ): Promise<WebhookEventRow>;
  updateWebhookEvent(id: string, patch: WebhookEventPatch): Promise<void>;
  findSubscriptionById(id: string): Promise<SubscriptionRow | null>;
  findSubscriptionByProviderId(providerSubscriptionId: string): Promise<SubscriptionRow | null>;
  findPaymentByProviderId(providerPaymentId: string): Promise<PaymentRow | null>;
  insertPayment(
    row: Database["public"]["Tables"]["commercial_payments"]["Insert"],
  ): Promise<PaymentRow>;
  updatePayment(id: string, patch: PaymentPatch): Promise<void>;
  updateSubscription(id: string, patch: SubscriptionPatch): Promise<void>;
  insertSubscriptionEvent(row: {
    subscription_id: string;
    event_type: string;
    details: { [key: string]: Json };
    actor_id?: string | null;
  }): Promise<void>;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "23505"
  );
}

function addInterval(baseIso: string, interval: string): string | null {
  const base = new Date(baseIso);
  if (Number.isNaN(base.getTime())) return null;
  if (interval === "monthly") base.setMonth(base.getMonth() + 1);
  else if (interval === "annual" || interval === "yearly") base.setFullYear(base.getFullYear() + 1);
  else if (interval === "quarterly") base.setMonth(base.getMonth() + 3);
  else if (interval === "semiannual") base.setMonth(base.getMonth() + 6);
  else return null;
  return base.toISOString();
}

type ApplyOutcome = { result: LedgerApplyResult; errorCode?: string };

async function applyEventToSubscription(
  event: PaymentEvent,
  store: LedgerStore,
): Promise<ApplyOutcome & { paymentId?: string | null }> {
  // Resolve a assinatura: primeiro pelo id da pré-aprovação; depois pela linha
  // do pagamento (quando o aviso traz só a referência do pedido, como o
  // tópico `payment`, que não carrega o id da pré-aprovação).
  let subscription: SubscriptionRow | null = null;
  if (event.externalSubscriptionId) {
    subscription = await store.findSubscriptionByProviderId(event.externalSubscriptionId);
  }
  let existingPayment: PaymentRow | null = null;
  if (event.externalPaymentId) {
    existingPayment = await store.findPaymentByProviderId(event.externalPaymentId);
    if (!subscription && existingPayment) {
      subscription = await store.findSubscriptionById(existingPayment.subscription_id);
    }
  }
  if (!subscription) {
    return { result: "review", errorCode: "subscription_not_found" };
  }

  // Valor e moeda: só validam quando houve movimento de dinheiro.
  const movesMoney =
    event.kind === "payment.confirmed" ||
    event.kind === "refund.confirmed" ||
    event.kind === "chargeback.confirmed";
  if (
    movesMoney &&
    event.amountCents !== undefined &&
    (event.amountCents !== subscription.contracted_amount_cents ||
      (event.currency !== undefined && event.currency !== subscription.currency))
  ) {
    return { result: "review", errorCode: "amount_mismatch" };
  }

  const subscriptionEvent = async (eventType: string, details: { [key: string]: Json }) => {
    await store.insertSubscriptionEvent({
      subscription_id: subscription!.id,
      event_type: eventType,
      details,
      actor_id: null,
    });
  };

  switch (event.kind) {
    case "payment.confirmed": {
      let paymentId: string | null = existingPayment?.id ?? null;
      if (!existingPayment && event.externalPaymentId) {
        const inserted = await store.insertPayment({
          subscription_id: subscription.id,
          provider: PROVIDER,
          provider_payment_id: event.externalPaymentId,
          amount_cents: event.amountCents ?? subscription.contracted_amount_cents,
          currency: event.currency ?? subscription.currency,
          status: "approved",
          paid_at: event.occurredAt,
          refunded_amount_cents: 0,
          provider_updated_at: event.occurredAt,
        });
        paymentId = inserted.id;
      }
      // Novo período: começa no fim do período atual quando ele ainda está no
      // futuro (renovação antecipada não encurta o acesso) e só anda para
      // frente — nunca regride period_end.
      const base =
        subscription.period_end &&
        Date.parse(subscription.period_end) > Date.parse(event.occurredAt)
          ? subscription.period_end
          : event.occurredAt;
      const newEnd = addInterval(base, subscription.billing_interval);
      const periodChanged =
        newEnd !== null &&
        (subscription.period_end === null ||
          Date.parse(newEnd) > Date.parse(subscription.period_end));
      const statusChanged = subscription.status !== "active";
      if (statusChanged || periodChanged) {
        const patch: SubscriptionPatch = { status: "active" };
        if (periodChanged && newEnd !== null) {
          patch.period_start = base;
          patch.period_end = newEnd;
        }
        await store.updateSubscription(subscription.id, patch);
        await subscriptionEvent("payment.confirmed", {
          provider_payment_id: event.externalPaymentId ?? null,
          amount_cents: event.amountCents ?? subscription.contracted_amount_cents,
          period_end: newEnd,
        });
      }
      return { result: "applied", paymentId };
    }
    case "payment.failed": {
      // Só registro: nenhum acesso muda. Não sobrescreve uma linha de
      // pagamento já aprovada com o mesmo id.
      if (!existingPayment && event.externalPaymentId) {
        await store.insertPayment({
          subscription_id: subscription.id,
          provider: PROVIDER,
          provider_payment_id: event.externalPaymentId,
          amount_cents: event.amountCents ?? subscription.contracted_amount_cents,
          currency: event.currency ?? subscription.currency,
          status: "failed",
          paid_at: null,
          refunded_amount_cents: 0,
          provider_updated_at: event.occurredAt,
        });
      }
      return { result: "applied" };
    }
    case "refund.confirmed": {
      // Registra o reembolso na linha do pagamento; a assinatura não muda por
      // aqui (o estorno/chargeback é o caso que suspende — ver abaixo).
      if (existingPayment) {
        await store.updatePayment(existingPayment.id, {
          status: "refunded",
          refunded_amount_cents: event.amountCents ?? existingPayment.refunded_amount_cents,
          provider_updated_at: event.occurredAt,
        });
      }
      return { result: "applied" };
    }
    case "chargeback.confirmed": {
      if (existingPayment) {
        await store.updatePayment(existingPayment.id, {
          refunded_amount_cents: event.amountCents ?? existingPayment.refunded_amount_cents,
          provider_updated_at: event.occurredAt,
        });
      }
      if (subscription.status !== "suspended") {
        await store.updateSubscription(subscription.id, { status: "suspended" });
        await subscriptionEvent("chargeback.confirmed", {
          provider_payment_id: event.externalPaymentId ?? null,
          amount_cents: event.amountCents ?? null,
        });
      }
      return { result: "applied" };
    }
    case "subscription.cancelled": {
      // Cancela ao fim do período: o acesso pago é preservado até period_end.
      if (!subscription.cancel_at_period_end) {
        await store.updateSubscription(subscription.id, {
          cancel_at_period_end: true,
        });
        await subscriptionEvent("subscription.cancelled", {
          provider_subscription_id: event.externalSubscriptionId,
        });
      }
      return { result: "applied" };
    }
    case "subscription.paused": {
      if (subscription.status !== "suspended") {
        await store.updateSubscription(subscription.id, { status: "suspended" });
        await subscriptionEvent("subscription.paused", {
          provider_subscription_id: event.externalSubscriptionId,
        });
      }
      return { result: "applied" };
    }
    case "subscription.authorized": {
      // Só registro: a autorização em si NÃO libera acesso. A liberação só
      // acontece quando o pagamento autorizado é aprovado (payment.confirmed).
      return { result: "applied" };
    }
  }
}

export async function applyVerifiedEvent(
  event: PaymentEvent,
  store: LedgerStore = supabaseLedgerStore(),
  // De onde veio a confiança no evento, só para a auditoria: `true` quando o
  // HMAC do aviso foi conferido, `false` quando a verificação foi por busca
  // na API (sem segredo de webhook). O padrão `true` preserva os chamadores
  // antigos; o caminho do webhook sempre passa o modo real.
  options?: { signatureVerified?: boolean },
): Promise<LedgerApplyResult> {
  let webhookEvent = await store.findWebhookEvent(PROVIDER, event.eventId);
  if (webhookEvent?.processed_at) return "duplicate";
  if (!webhookEvent) {
    try {
      webhookEvent = await store.insertWebhookEvent({
        provider: PROVIDER,
        provider_event_id: event.eventId,
        event_type: event.kind,
        occurred_at: event.occurredAt,
        received_at: new Date().toISOString(),
        payment_id: null,
        processed_at: null,
        processing_status: "received",
        signature_verified: options?.signatureVerified ?? true,
        error_code: null,
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      webhookEvent = await store.findWebhookEvent(PROVIDER, event.eventId);
      if (!webhookEvent) throw error;
      if (webhookEvent.processed_at) return "duplicate";
    }
  }
  // Se cair aqui, o evento está como "received": retoma o processamento.
  const outcome = await applyEventToSubscription(event, store);
  const patch: WebhookEventPatch = {
    processing_status: outcome.result === "review" ? "review" : "processed",
    processed_at: new Date().toISOString(),
  };
  if (outcome.paymentId !== undefined) patch.payment_id = outcome.paymentId;
  if (outcome.errorCode !== undefined) patch.error_code = outcome.errorCode;
  await store.updateWebhookEvent(webhookEvent.id, patch);
  return outcome.result;
}

export function supabaseLedgerStore(): LedgerStore {
  const getDb = async () => {
    const { supabaseAdmin } = await import("../integrations/supabase/client.server");
    return supabaseAdmin;
  };
  const fail = (where: string, error: unknown): never => {
    throw Error(
      `Livro-caixa falhou em ${where}: ${error instanceof Error ? error.message : String(error)}`,
    );
  };
  return {
    async findWebhookEvent(provider, providerEventId) {
      const db = await getDb();
      const { data, error } = await db
        .from("commercial_payment_webhook_events")
        .select("*")
        .eq("provider", provider)
        .eq("provider_event_id", providerEventId)
        .order("received_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) fail("buscar evento de webhook", error);
      return data;
    },
    async insertWebhookEvent(row) {
      const db = await getDb();
      const { data, error } = await db
        .from("commercial_payment_webhook_events")
        .insert(row)
        .select("*")
        .single();
      if (error || !data) {
        // Preserva o código do erro (ex.: 23505 de violação de único) para o
        // dedupe tratar a corrida entre duas entregas iguais.
        const thrown = new Error("Falha ao registrar evento de webhook.");
        (thrown as { code?: unknown }).code = (error as { code?: unknown }).code;
        throw thrown;
      }
      return data;
    },
    async updateWebhookEvent(id, patch) {
      const db = await getDb();
      const { error } = await db
        .from("commercial_payment_webhook_events")
        .update(patch)
        .eq("id", id);
      if (error) fail("atualizar evento de webhook", error);
    },
    async findSubscriptionById(id) {
      const db = await getDb();
      const { data, error } = await db
        .from("commercial_subscriptions")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) fail("buscar assinatura", error);
      return data;
    },
    async findSubscriptionByProviderId(providerSubscriptionId) {
      const db = await getDb();
      const { data, error } = await db
        .from("commercial_subscriptions")
        .select("*")
        .eq("provider_subscription_id", providerSubscriptionId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) fail("buscar assinatura pelo provedor", error);
      return data;
    },
    async findPaymentByProviderId(providerPaymentId) {
      const db = await getDb();
      const { data, error } = await db
        .from("commercial_payments")
        .select("*")
        .eq("provider_payment_id", providerPaymentId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) fail("buscar pagamento", error);
      return data;
    },
    async insertPayment(row) {
      const db = await getDb();
      const { data, error } = await db.from("commercial_payments").insert(row).select("*").single();
      if (error) fail("registrar pagamento", error);
      if (!data) throw Error("Pagamento não registrado.");
      return data;
    },
    async updatePayment(id, patch) {
      const db = await getDb();
      const { error } = await db.from("commercial_payments").update(patch).eq("id", id);
      if (error) fail("atualizar pagamento", error);
    },
    async updateSubscription(id, patch) {
      const db = await getDb();
      const { error } = await db.from("commercial_subscriptions").update(patch).eq("id", id);
      if (error) fail("atualizar assinatura", error);
    },
    async insertSubscriptionEvent(row) {
      const db = await getDb();
      const { error } = await db.from("commercial_subscription_events").insert({
        subscription_id: row.subscription_id,
        event_type: row.event_type,
        details: row.details,
        actor_id: row.actor_id ?? null,
      });
      if (error) fail("registrar evento da assinatura", error);
    },
  };
}

export const commercialLedger: PaymentLedger = {
  applyVerifiedEvent: (providerId, event, options) => {
    if (providerId !== PROVIDER)
      throw Error("Provedor de pagamento incompatível com este livro-caixa.");
    return applyVerifiedEvent(event, undefined, options);
  },
};
