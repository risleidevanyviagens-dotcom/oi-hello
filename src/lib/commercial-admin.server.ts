// Administração comercial: listar, ver, cancelar e reembolsar assinaturas.
// Lógica pura e testável (o acesso ao banco fica no `CommercialAdminStore`);
// as server functions ficam em `subscription-admin-api.ts`.
//
// Regras:
// - Cancelar é feito primeiro no Mercado Pago e só depois marcado aqui
//   (o acesso pago é preservado até o fim do período); se o provedor
//   falhar, nada é marcado. Mesma regra do cancelamento feito pela cliente.
// - Reembolsar atualiza só a linha do pagamento (status "refunded" e valor
//   reembolsado somado) e registra o evento; a assinatura NÃO muda — o
//   estorno/chargeback é o caso que suspende, e ele chega pelo webhook.
//   Não se fabrica evento para o livro-caixa: o webhook do Mercado Pago
//   confirma o reembolso depois, e o handler `refund.confirmed` é
//   idempotente sobre a mesma linha.
// - Nunca liberar acesso sem pagamento verificado; nunca estender
//   `period_end` por aqui.

import type { Database, Json } from "../integrations/supabase/types";
import type { PaymentProvider } from "./payments.server";

type SubscriptionRow = Database["public"]["Tables"]["commercial_subscriptions"]["Row"];
type PaymentRow = Database["public"]["Tables"]["commercial_payments"]["Row"];
type SubscriptionEventRow = Database["public"]["Tables"]["commercial_subscription_events"]["Row"];
type PlanRow = Database["public"]["Tables"]["commercial_plans"]["Row"];

type SubscriptionPatch = Database["public"]["Tables"]["commercial_subscriptions"]["Update"];
type PaymentPatch = Database["public"]["Tables"]["commercial_payments"]["Update"];

export type SubscriptionSummary = SubscriptionRow & { plan_name: string | null };

export interface CommercialAdminStore {
  listSubscriptions(filters: {
    userId?: string;
    status?: string;
    planId?: string;
    offset: number;
    limit: number;
  }): Promise<SubscriptionRow[]>;
  countSubscriptions(filters: {
    userId?: string;
    status?: string;
    planId?: string;
  }): Promise<number>;
  findSubscriptionById(id: string): Promise<SubscriptionRow | null>;
  findPlanById(id: string): Promise<PlanRow | null>;
  listPayments(subscriptionId: string): Promise<PaymentRow[]>;
  listSubscriptionEvents(subscriptionId: string, limit: number): Promise<SubscriptionEventRow[]>;
  findPaymentById(id: string): Promise<PaymentRow | null>;
  updateSubscription(id: string, patch: SubscriptionPatch): Promise<void>;
  updatePayment(id: string, patch: PaymentPatch): Promise<void>;
  insertSubscriptionEvent(row: {
    subscription_id: string;
    event_type: string;
    details: { [key: string]: Json };
    actor_id?: string | null;
  }): Promise<void>;
}

export const COMMERCIAL_ADMIN_PAGE_SIZE = 50;

export async function listCommercialSubscriptions(
  store: CommercialAdminStore,
  filters: { userId?: string; status?: string; planId?: string; page: number },
): Promise<{ rows: SubscriptionSummary[]; count: number }> {
  const offset = filters.page * COMMERCIAL_ADMIN_PAGE_SIZE;
  const [rows, count] = await Promise.all([
    store.listSubscriptions({ ...filters, offset, limit: COMMERCIAL_ADMIN_PAGE_SIZE }),
    store.countSubscriptions(filters),
  ]);
  const planNames = new Map<string, string>();
  for (const row of rows) {
    if (!planNames.has(row.plan_id)) {
      const plan = await store.findPlanById(row.plan_id);
      planNames.set(row.plan_id, plan?.name ?? "");
    }
  }
  return {
    rows: rows.map((row) => ({ ...row, plan_name: planNames.get(row.plan_id) ?? null })),
    count,
  };
}

export async function getCommercialSubscription(
  store: CommercialAdminStore,
  id: string,
): Promise<{
  subscription: SubscriptionSummary;
  payments: PaymentRow[];
  events: SubscriptionEventRow[];
} | null> {
  const subscription = await store.findSubscriptionById(id);
  if (!subscription) return null;
  const plan = await store.findPlanById(subscription.plan_id);
  const [payments, events] = await Promise.all([
    store.listPayments(subscription.id),
    store.listSubscriptionEvents(subscription.id, 100),
  ]);
  return {
    subscription: { ...subscription, plan_name: plan?.name ?? null },
    payments,
    events,
  };
}

export async function cancelCommercialSubscription(
  store: CommercialAdminStore,
  provider: PaymentProvider | null,
  id: string,
  adminId: string,
): Promise<{ alreadyCancelled: boolean; periodEnd: string | null }> {
  const subscription = await store.findSubscriptionById(id);
  if (!subscription) throw Error("Assinatura não encontrada.");
  if (subscription.cancel_at_period_end)
    return { alreadyCancelled: true, periodEnd: subscription.period_end };
  if (subscription.provider_subscription_id) {
    if (!provider) throw Error("Pagamento indisponível no momento. Tente novamente mais tarde.");
    // Primeiro no provedor; só depois marca aqui — se falhar, nada muda.
    await provider.cancelSubscription(
      subscription.provider_subscription_id,
      `admin-cancel-${subscription.id}`,
    );
  }
  await store.updateSubscription(subscription.id, { cancel_at_period_end: true });
  await store.insertSubscriptionEvent({
    subscription_id: subscription.id,
    event_type: "admin.subscription.cancelled",
    details: {
      actor: "admin",
      provider_subscription_id: subscription.provider_subscription_id,
    },
    actor_id: adminId,
  });
  return { alreadyCancelled: false, periodEnd: subscription.period_end };
}

export async function refundCommercialPayment(
  store: CommercialAdminStore,
  provider: PaymentProvider | null,
  paymentId: string,
  amountCents: number,
  adminId: string,
): Promise<{ refundedAmountCents: number; paymentStatus: string }> {
  const payment = await store.findPaymentById(paymentId);
  if (!payment) throw Error("Pagamento não encontrado.");
  const remaining = payment.amount_cents - payment.refunded_amount_cents;
  if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > remaining)
    throw Error("Valor de reembolso inválido.");
  if (!provider) throw Error("Pagamento indisponível no momento. Tente novamente mais tarde.");
  // Chave estável (pagamento + valor): repetir o mesmo reembolso não cobra
  // duas vezes no provedor; um valor diferente gera outra chave.
  await provider.refund(
    payment.provider_payment_id,
    amountCents,
    `admin-refund-${payment.id}-${amountCents}`,
  );
  const refundedAmountCents = payment.refunded_amount_cents + amountCents;
  await store.updatePayment(payment.id, {
    status: "refunded",
    refunded_amount_cents: refundedAmountCents,
  });
  await store.insertSubscriptionEvent({
    subscription_id: payment.subscription_id,
    event_type: "admin.payment.refunded",
    details: {
      actor: "admin",
      provider_payment_id: payment.provider_payment_id,
      amount_cents: amountCents,
    },
    actor_id: adminId,
  });
  return { refundedAmountCents, paymentStatus: "refunded" };
}

export function supabaseCommercialAdminStore(): CommercialAdminStore {
  const getDb = async () => {
    const { supabaseAdmin } = await import("../integrations/supabase/client.server");
    return supabaseAdmin;
  };
  const fail = (where: string, error: unknown): never => {
    throw Error(
      `Administração comercial falhou em ${where}: ${error instanceof Error ? error.message : String(error)}`,
    );
  };
  const applyFilters = <Q extends { eq: (c: string, v: string) => Q }>(
    query: Q,
    filters: { userId?: string; status?: string; planId?: string },
  ): Q => {
    let result = query;
    if (filters.userId) result = result.eq("user_id", filters.userId);
    if (filters.status) result = result.eq("status", filters.status);
    if (filters.planId) result = result.eq("plan_id", filters.planId);
    return result;
  };
  return {
    async listSubscriptions(filters) {
      const db = await getDb();
      const { data, error } = await applyFilters(
        db.from("commercial_subscriptions").select("*"),
        filters,
      )
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(filters.offset, filters.offset + filters.limit - 1);
      if (error) fail("listar assinaturas", error);
      return data ?? [];
    },
    async countSubscriptions(filters) {
      const db = await getDb();
      const { count, error } = await applyFilters(
        db.from("commercial_subscriptions").select("id", { count: "exact", head: true }),
        filters,
      );
      if (error) fail("contar assinaturas", error);
      return count ?? 0;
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
    async findPlanById(id) {
      const db = await getDb();
      const { data, error } = await db
        .from("commercial_plans")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) fail("buscar plano", error);
      return data;
    },
    async listPayments(subscriptionId) {
      const db = await getDb();
      const { data, error } = await db
        .from("commercial_payments")
        .select("*")
        .eq("subscription_id", subscriptionId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false });
      if (error) fail("listar pagamentos", error);
      return data ?? [];
    },
    async listSubscriptionEvents(subscriptionId, limit) {
      const db = await getDb();
      const { data, error } = await db
        .from("commercial_subscription_events")
        .select("*")
        .eq("subscription_id", subscriptionId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(limit);
      if (error) fail("listar eventos da assinatura", error);
      return data ?? [];
    },
    async findPaymentById(id) {
      const db = await getDb();
      const { data, error } = await db
        .from("commercial_payments")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) fail("buscar pagamento", error);
      return data;
    },
    async updateSubscription(id, patch) {
      const db = await getDb();
      const { error } = await db.from("commercial_subscriptions").update(patch).eq("id", id);
      if (error) fail("atualizar assinatura", error);
    },
    async updatePayment(id, patch) {
      const db = await getDb();
      const { error } = await db.from("commercial_payments").update(patch).eq("id", id);
      if (error) fail("atualizar pagamento", error);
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
