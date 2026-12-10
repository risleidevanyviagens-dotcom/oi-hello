import { describe, it, expect } from "vitest";
import {
  cancelCommercialSubscription,
  getCommercialSubscription,
  listCommercialSubscriptions,
  refundCommercialPayment,
} from "../lib/commercial-admin.server";
import type { CommercialAdminStore } from "../lib/commercial-admin.server";
import type { PaymentProvider } from "../lib/payments.server";
import type { Database } from "../integrations/supabase/types";

type SubscriptionRow = Database["public"]["Tables"]["commercial_subscriptions"]["Row"];
type PaymentRow = Database["public"]["Tables"]["commercial_payments"]["Row"];
type SubscriptionEventRow = Database["public"]["Tables"]["commercial_subscription_events"]["Row"];
type PlanRow = Database["public"]["Tables"]["commercial_plans"]["Row"];

function subscription(overrides: Partial<SubscriptionRow> = {}): SubscriptionRow {
  return {
    id: "sub-1",
    user_id: "user-1",
    plan_id: "basico",
    price_id: "price-1",
    billing_interval: "monthly",
    currency: "BRL",
    contracted_amount_cents: 1990,
    status: "pending",
    period_start: null,
    period_end: null,
    cancel_at_period_end: false,
    provider: "mercado-pago",
    provider_subscription_id: "pre-1",
    created_at: "2027-01-01T00:00:00Z",
    updated_at: "2027-01-01T00:00:00Z",
    ...overrides,
  };
}

function payment(overrides: Partial<PaymentRow> = {}): PaymentRow {
  return {
    id: "pay-1",
    subscription_id: "sub-1",
    provider: "mercado-pago",
    provider_payment_id: "555",
    amount_cents: 1990,
    currency: "BRL",
    status: "approved",
    paid_at: "2027-01-01T00:00:00Z",
    refunded_amount_cents: 0,
    provider_updated_at: "2027-01-01T00:00:00Z",
    created_at: "2027-01-01T00:00:00Z",
    updated_at: "2027-01-01T00:00:00Z",
    ...overrides,
  };
}

function plan(overrides: Partial<PlanRow> = {}): PlanRow {
  return {
    id: "basico",
    name: "Básico",
    benefits: [],
    ai_plan_id: null,
    enabled: true,
    created_at: "2027-01-01T00:00:00Z",
    updated_at: "2027-01-01T00:00:00Z",
    ...overrides,
  };
}

class MemoryStore implements CommercialAdminStore {
  subscriptions = new Map<string, SubscriptionRow>();
  payments = new Map<string, PaymentRow>();
  plans = new Map<string, PlanRow>();
  events: SubscriptionEventRow[] = [];
  order: string[] = [];
  private seq = 1;

  async listSubscriptions(filters: {
    userId?: string;
    status?: string;
    planId?: string;
    offset: number;
    limit: number;
  }) {
    const rows = [...this.subscriptions.values()]
      .filter(
        (r) =>
          (!filters.userId || r.user_id === filters.userId) &&
          (!filters.status || r.status === filters.status) &&
          (!filters.planId || r.plan_id === filters.planId),
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
    return rows.slice(filters.offset, filters.offset + filters.limit);
  }

  async countSubscriptions(filters: { userId?: string; status?: string; planId?: string }) {
    return [...this.subscriptions.values()].filter(
      (r) =>
        (!filters.userId || r.user_id === filters.userId) &&
        (!filters.status || r.status === filters.status) &&
        (!filters.planId || r.plan_id === filters.planId),
    ).length;
  }

  async findSubscriptionById(id: string) {
    return this.subscriptions.get(id) ?? null;
  }

  async findPlanById(id: string) {
    return this.plans.get(id) ?? null;
  }

  async listPayments(subscriptionId: string) {
    return [...this.payments.values()].filter((p) => p.subscription_id === subscriptionId);
  }

  async listSubscriptionEvents(subscriptionId: string, limit: number) {
    return this.events.filter((e) => e.subscription_id === subscriptionId).slice(0, limit);
  }

  async findPaymentById(id: string) {
    return this.payments.get(id) ?? null;
  }

  async updateSubscription(
    id: string,
    patch: Database["public"]["Tables"]["commercial_subscriptions"]["Update"],
  ) {
    this.order.push("db:updateSubscription");
    const row = this.subscriptions.get(id);
    if (row) this.subscriptions.set(id, { ...row, ...patch });
  }

  async updatePayment(
    id: string,
    patch: Database["public"]["Tables"]["commercial_payments"]["Update"],
  ) {
    this.order.push("db:updatePayment");
    const row = this.payments.get(id);
    if (row) this.payments.set(id, { ...row, ...patch });
  }

  async insertSubscriptionEvent(row: {
    subscription_id: string;
    event_type: string;
    details: { [key: string]: unknown };
    actor_id?: string | null;
  }) {
    this.events.push({
      id: `evt-${this.seq++}`,
      subscription_id: row.subscription_id,
      event_type: row.event_type,
      details: row.details as never,
      actor_id: row.actor_id ?? null,
      created_at: new Date().toISOString(),
    });
  }
}

function fakeProvider(log: string[], fail = false): PaymentProvider {
  return {
    id: "mercado-pago",
    capabilities: {
      pix: false,
      card: true,
      recurringPix: false,
      recurringCard: true,
      refunds: true,
      coupons: true,
    },
    createCheckout: async () => {
      throw Error("não usado");
    },
    cancelSubscription: async (externalId, key) => {
      log.push(`provider:cancel:${externalId}:${key}`);
      if (fail) throw Error("Falha no provedor.");
    },
    refund: async (externalPaymentId, amountCents, key) => {
      log.push(`provider:refund:${externalPaymentId}:${amountCents}:${key}`);
      if (fail) throw Error("Falha no provedor.");
    },
    verifyWebhook: async () => {
      throw Error("não usado");
    },
  };
}

describe("listCommercialSubscriptions", () => {
  it("filters by status, plan and user, paginates and resolves the plan name", async () => {
    const store = new MemoryStore();
    store.plans.set("basico", plan());
    store.subscriptions.set("sub-1", subscription({ status: "active" }));
    store.subscriptions.set(
      "sub-2",
      subscription({ id: "sub-2", user_id: "user-2", status: "pending" }),
    );
    store.subscriptions.set(
      "sub-3",
      subscription({ id: "sub-3", status: "active", created_at: "2027-01-02T00:00:00Z" }),
    );
    const all = await listCommercialSubscriptions(store, { page: 0 });
    expect(all.count).toBe(3);
    expect(all.rows).toHaveLength(3);
    expect(all.rows[0]?.plan_name).toBe("Básico");
    const active = await listCommercialSubscriptions(store, { status: "active", page: 0 });
    expect(active.count).toBe(2);
    const byUser = await listCommercialSubscriptions(store, { userId: "user-2", page: 0 });
    expect(byUser.count).toBe(1);
    expect(byUser.rows[0]?.id).toBe("sub-2");
  });
});

describe("getCommercialSubscription", () => {
  it("returns the subscription with payments and events, or null when missing", async () => {
    const store = new MemoryStore();
    store.plans.set("basico", plan());
    store.subscriptions.set("sub-1", subscription());
    store.payments.set("pay-1", payment());
    store.events.push({
      id: "evt-1",
      subscription_id: "sub-1",
      event_type: "subscription.created",
      details: {},
      actor_id: "user-1",
      created_at: "2027-01-01T00:00:00Z",
    });
    const detail = await getCommercialSubscription(store, "sub-1");
    expect(detail?.subscription.plan_name).toBe("Básico");
    expect(detail?.payments).toHaveLength(1);
    expect(detail?.events).toHaveLength(1);
    expect(await getCommercialSubscription(store, "missing")).toBeNull();
  });
});

describe("cancelCommercialSubscription", () => {
  it("cancels at the provider first, then marks locally and records the admin event", async () => {
    const store = new MemoryStore();
    store.subscriptions.set(
      "sub-1",
      subscription({ status: "active", period_end: "2027-02-01T00:00:00Z" }),
    );
    const log: string[] = [];
    const provider = fakeProvider(log);
    const result = await cancelCommercialSubscription(store, provider, "sub-1", "admin-1");
    expect(result).toEqual({ alreadyCancelled: false, periodEnd: "2027-02-01T00:00:00Z" });
    expect(log[0]).toBe("provider:cancel:pre-1:admin-cancel-sub-1");
    expect(store.order[0]).toBe("db:updateSubscription");
    const updated = store.subscriptions.get("sub-1");
    expect(updated?.cancel_at_period_end).toBe(true);
    expect(store.events).toHaveLength(1);
    expect(store.events[0]?.event_type).toBe("admin.subscription.cancelled");
    expect(store.events[0]?.actor_id).toBe("admin-1");
  });

  it("marks locally without a provider call when there is no provider subscription id", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription({ provider_subscription_id: null }));
    const log: string[] = [];
    const result = await cancelCommercialSubscription(store, fakeProvider(log), "sub-1", "admin-1");
    expect(result.alreadyCancelled).toBe(false);
    expect(log).toHaveLength(0);
    expect(store.subscriptions.get("sub-1")?.cancel_at_period_end).toBe(true);
  });

  it("does nothing new when already marked for cancellation at period end", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription({ cancel_at_period_end: true }));
    const log: string[] = [];
    const result = await cancelCommercialSubscription(store, fakeProvider(log), "sub-1", "admin-1");
    expect(result).toEqual({ alreadyCancelled: true, periodEnd: null });
    expect(log).toHaveLength(0);
    expect(store.events).toHaveLength(0);
  });

  it("marks nothing when the provider fails", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription());
    const log: string[] = [];
    await expect(
      cancelCommercialSubscription(store, fakeProvider(log, true), "sub-1", "admin-1"),
    ).rejects.toThrow("Falha no provedor.");
    expect(store.subscriptions.get("sub-1")?.cancel_at_period_end).toBe(false);
    expect(store.events).toHaveLength(0);
  });

  it("refuses without a provider when the subscription has a provider id", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription());
    await expect(cancelCommercialSubscription(store, null, "sub-1", "admin-1")).rejects.toThrow(
      "Pagamento indisponível",
    );
    expect(store.subscriptions.get("sub-1")?.cancel_at_period_end).toBe(false);
  });

  it("throws when the subscription does not exist", async () => {
    const store = new MemoryStore();
    await expect(
      cancelCommercialSubscription(store, fakeProvider([]), "missing", "admin-1"),
    ).rejects.toThrow("Assinatura não encontrada.");
  });
});

describe("refundCommercialPayment", () => {
  it("refunds at the provider, updates the payment row and records the admin event", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription({ status: "active" }));
    store.payments.set("pay-1", payment());
    const log: string[] = [];
    const result = await refundCommercialPayment(
      store,
      fakeProvider(log),
      "pay-1",
      1990,
      "admin-1",
    );
    expect(result).toEqual({ refundedAmountCents: 1990, paymentStatus: "refunded" });
    expect(log[0]).toBe("provider:refund:555:1990:admin-refund-pay-1-1990");
    const updated = store.payments.get("pay-1");
    expect(updated?.status).toBe("refunded");
    expect(updated?.refunded_amount_cents).toBe(1990);
    expect(store.subscriptions.get("sub-1")?.status).toBe("active");
    expect(store.events).toHaveLength(1);
    expect(store.events[0]?.event_type).toBe("admin.payment.refunded");
    expect(store.events[0]?.actor_id).toBe("admin-1");
  });

  it("sums a partial refund onto the amount already refunded", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription());
    store.payments.set("pay-1", payment({ refunded_amount_cents: 500, status: "refunded" }));
    const result = await refundCommercialPayment(store, fakeProvider([]), "pay-1", 400, "admin-1");
    expect(result.refundedAmountCents).toBe(900);
  });

  it("rejects an invalid amount without calling the provider", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription());
    store.payments.set("pay-1", payment());
    const log: string[] = [];
    await expect(
      refundCommercialPayment(store, fakeProvider(log), "pay-1", 0, "admin-1"),
    ).rejects.toThrow("Valor de reembolso inválido.");
    await expect(
      refundCommercialPayment(store, fakeProvider(log), "pay-1", 1991, "admin-1"),
    ).rejects.toThrow("Valor de reembolso inválido.");
    expect(log).toHaveLength(0);
    expect(store.payments.get("pay-1")?.refunded_amount_cents).toBe(0);
  });

  it("marks nothing when the provider fails", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription());
    store.payments.set("pay-1", payment());
    await expect(
      refundCommercialPayment(store, fakeProvider([], true), "pay-1", 1990, "admin-1"),
    ).rejects.toThrow("Falha no provedor.");
    expect(store.payments.get("pay-1")?.status).toBe("approved");
    expect(store.events).toHaveLength(0);
  });

  it("throws when the payment does not exist", async () => {
    const store = new MemoryStore();
    await expect(
      refundCommercialPayment(store, fakeProvider([]), "missing", 1990, "admin-1"),
    ).rejects.toThrow("Pagamento não encontrado.");
  });
});
