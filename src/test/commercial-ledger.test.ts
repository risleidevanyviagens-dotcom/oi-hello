import { describe, it, expect } from "vitest";
import { applyVerifiedEvent } from "../lib/commercial-ledger.server";
import type { LedgerStore } from "../lib/commercial-ledger.server";
import type { PaymentEvent } from "../lib/payments.server";
import type { Database, Json } from "../integrations/supabase/types";

type SubscriptionRow = Database["public"]["Tables"]["commercial_subscriptions"]["Row"];
type PaymentRow = Database["public"]["Tables"]["commercial_payments"]["Row"];
type WebhookEventRow = Database["public"]["Tables"]["commercial_payment_webhook_events"]["Row"];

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

class MemoryStore implements LedgerStore {
  subscriptions = new Map<string, SubscriptionRow>();
  payments = new Map<string, PaymentRow>();
  webhookEvents = new Map<string, WebhookEventRow>();
  subscriptionEvents: { subscription_id: string; event_type: string; details: unknown }[] = [];
  private seq = 1;

  private nextId(prefix: string) {
    return `${prefix}-${this.seq++}`;
  }

  async findWebhookEvent(provider: string, providerEventId: string) {
    for (const row of this.webhookEvents.values()) {
      if (row.provider === provider && row.provider_event_id === providerEventId) return row;
    }
    return null;
  }

  async insertWebhookEvent(
    row: Database["public"]["Tables"]["commercial_payment_webhook_events"]["Insert"],
  ) {
    const inserted: WebhookEventRow = {
      id: this.nextId("evt"),
      error_code: row.error_code ?? null,
      event_type: row.event_type,
      occurred_at: row.occurred_at ?? null,
      payment_id: row.payment_id ?? null,
      processed_at: row.processed_at ?? null,
      processing_status: row.processing_status ?? "received",
      provider: row.provider,
      provider_event_id: row.provider_event_id,
      received_at: row.received_at ?? new Date().toISOString(),
      signature_verified: row.signature_verified ?? false,
    };
    this.webhookEvents.set(inserted.id, inserted);
    return inserted;
  }

  async updateWebhookEvent(
    id: string,
    patch: Database["public"]["Tables"]["commercial_payment_webhook_events"]["Update"],
  ) {
    const row = this.webhookEvents.get(id);
    if (row) this.webhookEvents.set(id, { ...row, ...patch });
  }

  async findSubscriptionById(id: string) {
    return this.subscriptions.get(id) ?? null;
  }

  async findSubscriptionByProviderId(providerSubscriptionId: string) {
    for (const row of this.subscriptions.values()) {
      if (row.provider_subscription_id === providerSubscriptionId) return row;
    }
    return null;
  }

  async findPaymentByProviderId(providerPaymentId: string) {
    for (const row of this.payments.values()) {
      if (row.provider_payment_id === providerPaymentId) return row;
    }
    return null;
  }

  async insertPayment(row: Database["public"]["Tables"]["commercial_payments"]["Insert"]) {
    const inserted: PaymentRow = {
      id: this.nextId("pay"),
      amount_cents: row.amount_cents,
      created_at: new Date().toISOString(),
      currency: row.currency ?? "BRL",
      paid_at: row.paid_at ?? null,
      provider: row.provider,
      provider_payment_id: row.provider_payment_id,
      provider_updated_at: row.provider_updated_at ?? null,
      refunded_amount_cents: row.refunded_amount_cents ?? 0,
      status: row.status ?? "approved",
      subscription_id: row.subscription_id,
      updated_at: new Date().toISOString(),
    };
    this.payments.set(inserted.id, inserted);
    return inserted;
  }

  async updatePayment(
    id: string,
    patch: Database["public"]["Tables"]["commercial_payments"]["Update"],
  ) {
    const row = this.payments.get(id);
    if (row) this.payments.set(id, { ...row, ...patch });
  }

  async updateSubscription(
    id: string,
    patch: Database["public"]["Tables"]["commercial_subscriptions"]["Update"],
  ) {
    const row = this.subscriptions.get(id);
    if (row) this.subscriptions.set(id, { ...row, ...patch });
  }

  async insertSubscriptionEvent(row: {
    subscription_id: string;
    event_type: string;
    details: { [key: string]: Json };
    actor_id?: string | null;
  }) {
    this.subscriptionEvents.push({
      subscription_id: row.subscription_id,
      event_type: row.event_type,
      details: row.details,
    });
  }
}

function confirmedEvent(overrides: Partial<PaymentEvent> = {}): PaymentEvent {
  return {
    eventId: "mercadopago:1001",
    externalSubscriptionId: "pre-1",
    externalPaymentId: "555",
    occurredAt: "2027-01-10T10:00:00Z",
    kind: "payment.confirmed",
    amountCents: 1990,
    currency: "BRL",
    periodStart: "2027-01-10T10:00:00Z",
    periodEnd: "2027-02-10T10:00:00Z",
    ...overrides,
  };
}

describe("applyVerifiedEvent — payment.confirmed", () => {
  it("activates the subscription, records the payment and marks processed", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription());
    const result = await applyVerifiedEvent(confirmedEvent(), store);
    expect(result).toBe("applied");
    const sub = store.subscriptions.get("sub-1")!;
    expect(sub.status).toBe("active");
    expect(sub.period_start).toBe("2027-01-10T10:00:00Z");
    expect(sub.period_end).toBe("2027-02-10T10:00:00.000Z");
    expect(store.payments.size).toBe(1);
    const payment = [...store.payments.values()][0]!;
    expect(payment).toMatchObject({
      provider_payment_id: "555",
      amount_cents: 1990,
      currency: "BRL",
      status: "approved",
    });
    expect(store.subscriptionEvents).toHaveLength(1);
    const webhookEvent = [...store.webhookEvents.values()][0]!;
    expect(webhookEvent.processing_status).toBe("processed");
    expect(webhookEvent.processed_at).not.toBeNull();
    expect(webhookEvent.payment_id).toBe(payment.id);
  });

  it("records signature_verified true by default (HMAC mode)", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription());
    const result = await applyVerifiedEvent(confirmedEvent(), store);
    expect(result).toBe("applied");
    const webhookEvent = [...store.webhookEvents.values()][0]!;
    expect(webhookEvent.signature_verified).toBe(true);
  });

  it("records signature_verified false when verification was by API lookup", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription());
    const result = await applyVerifiedEvent(confirmedEvent(), store, {
      signatureVerified: false,
    });
    expect(result).toBe("applied");
    const sub = store.subscriptions.get("sub-1")!;
    expect(sub.status).toBe("active");
    const webhookEvent = [...store.webhookEvents.values()][0]!;
    expect(webhookEvent.signature_verified).toBe(false);
  });

  it("returns duplicate on redelivery without touching anything", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription());
    await applyVerifiedEvent(confirmedEvent(), store);
    const result = await applyVerifiedEvent(confirmedEvent(), store);
    expect(result).toBe("duplicate");
    expect(store.payments.size).toBe(1);
    expect(store.subscriptionEvents).toHaveLength(1);
  });

  it("dedupes a sync eventId the same way (sync + webhook do not double-apply)", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription());
    const syncEvent = confirmedEvent({
      eventId: "mercadopago:sync-authorized-payment:555",
    });
    expect(await applyVerifiedEvent(syncEvent, store)).toBe("applied");
    expect(await applyVerifiedEvent(syncEvent, store)).toBe("duplicate");
    expect(store.payments.size).toBe(1);
    expect(store.subscriptionEvents).toHaveLength(1);
  });

  it("resumes after a crash between payment insert and marking processed", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription());
    // Simula a queda: pagamento já inserido, evento ainda como "received".
    const payment = await store.insertPayment({
      subscription_id: "sub-1",
      provider: "mercado-pago",
      provider_payment_id: "555",
      amount_cents: 1990,
      currency: "BRL",
      status: "approved",
      paid_at: "2027-01-10T10:00:00Z",
      refunded_amount_cents: 0,
      provider_updated_at: "2027-01-10T10:00:00Z",
    });
    await store.insertWebhookEvent({
      provider: "mercado-pago",
      provider_event_id: "mercadopago:1001",
      event_type: "payment.confirmed",
      occurred_at: "2027-01-10T10:00:00Z",
      received_at: "2027-01-10T10:00:05Z",
      payment_id: null,
      processed_at: null,
      processing_status: "received",
      signature_verified: true,
      error_code: null,
    });
    const result = await applyVerifiedEvent(confirmedEvent(), store);
    expect(result).toBe("applied");
    expect(store.payments.size).toBe(1);
    expect(store.payments.get(payment.id)).toBeDefined();
    expect(store.subscriptions.get("sub-1")!.status).toBe("active");
  });

  it("extends from the current period end on early renewal, never regresses", async () => {
    const store = new MemoryStore();
    store.subscriptions.set(
      "sub-1",
      subscription({
        status: "active",
        period_start: "2027-01-10T10:00:00Z",
        period_end: "2027-02-10T10:00:00Z",
      }),
    );
    const result = await applyVerifiedEvent(
      confirmedEvent({
        eventId: "mercadopago:1002",
        externalPaymentId: "556",
        occurredAt: "2027-02-05T10:00:00Z",
        periodStart: "2027-02-05T10:00:00Z",
        periodEnd: "2027-03-05T10:00:00Z",
      }),
      store,
    );
    expect(result).toBe("applied");
    const sub = store.subscriptions.get("sub-1")!;
    expect(sub.period_start).toBe("2027-02-10T10:00:00Z");
    expect(sub.period_end).toBe("2027-03-10T10:00:00.000Z");
  });

  it("goes to review on amount mismatch without granting access", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription());
    const result = await applyVerifiedEvent(confirmedEvent({ amountCents: 100 }), store);
    expect(result).toBe("review");
    expect(store.subscriptions.get("sub-1")!.status).toBe("pending");
    expect(store.payments.size).toBe(0);
    const webhookEvent = [...store.webhookEvents.values()][0]!;
    expect(webhookEvent.processing_status).toBe("review");
    expect(webhookEvent.error_code).toBe("amount_mismatch");
    // A repetição do mesmo aviso não reprocessa: já está revisado.
    expect(await applyVerifiedEvent(confirmedEvent({ amountCents: 100 }), store)).toBe("duplicate");
  });

  it("goes to review when the subscription does not exist", async () => {
    const store = new MemoryStore();
    const result = await applyVerifiedEvent(confirmedEvent(), store);
    expect(result).toBe("review");
    expect(store.payments.size).toBe(0);
    const webhookEvent = [...store.webhookEvents.values()][0]!;
    expect(webhookEvent.error_code).toBe("subscription_not_found");
  });

  it("resolves the subscription through the payment row", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription());
    await store.insertPayment({
      subscription_id: "sub-1",
      provider: "mercado-pago",
      provider_payment_id: "555",
      amount_cents: 1990,
      currency: "BRL",
      status: "failed",
      paid_at: null,
      refunded_amount_cents: 0,
      provider_updated_at: "2027-01-09T10:00:00Z",
    });
    // Aviso do tópico `payment`: traz só a referência do pedido, não o id da
    // pré-aprovação — a assinatura é achada pela linha do pagamento.
    const result = await applyVerifiedEvent(
      confirmedEvent({ externalSubscriptionId: "cv-abcdef12-k3j9x2" }),
      store,
    );
    expect(result).toBe("applied");
    expect(store.subscriptions.get("sub-1")!.status).toBe("active");
  });
});

describe("applyVerifiedEvent — other kinds", () => {
  it("subscription.authorized records only, grants nothing", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription());
    const result = await applyVerifiedEvent(
      {
        eventId: "mercadopago:2001",
        externalSubscriptionId: "pre-1",
        occurredAt: "2027-01-10T10:00:00Z",
        kind: "subscription.authorized",
      },
      store,
    );
    expect(result).toBe("applied");
    expect(store.subscriptions.get("sub-1")!.status).toBe("pending");
    expect(store.subscriptionEvents).toHaveLength(0);
  });

  it("subscription.cancelled keeps paid access until period end", async () => {
    const store = new MemoryStore();
    store.subscriptions.set(
      "sub-1",
      subscription({
        status: "active",
        period_start: "2027-01-10T10:00:00Z",
        period_end: "2027-02-10T10:00:00Z",
      }),
    );
    const result = await applyVerifiedEvent(
      {
        eventId: "mercadopago:2002",
        externalSubscriptionId: "pre-1",
        occurredAt: "2027-01-15T10:00:00Z",
        kind: "subscription.cancelled",
      },
      store,
    );
    expect(result).toBe("applied");
    const sub = store.subscriptions.get("sub-1")!;
    expect(sub.status).toBe("active");
    expect(sub.cancel_at_period_end).toBe(true);
    expect(sub.period_end).toBe("2027-02-10T10:00:00Z");
    expect(store.subscriptionEvents).toHaveLength(1);
    // Repetição: não duplica o evento da assinatura.
    await applyVerifiedEvent(
      {
        eventId: "mercadopago:2003",
        externalSubscriptionId: "pre-1",
        occurredAt: "2027-01-16T10:00:00Z",
        kind: "subscription.cancelled",
      },
      store,
    );
    expect(store.subscriptionEvents).toHaveLength(1);
  });

  it("subscription.paused suspends access", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription({ status: "active" }));
    const result = await applyVerifiedEvent(
      {
        eventId: "mercadopago:2004",
        externalSubscriptionId: "pre-1",
        occurredAt: "2027-01-15T10:00:00Z",
        kind: "subscription.paused",
      },
      store,
    );
    expect(result).toBe("applied");
    expect(store.subscriptions.get("sub-1")!.status).toBe("suspended");
  });

  it("payment.failed records the failed payment without granting access", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription());
    const result = await applyVerifiedEvent(
      {
        eventId: "mercadopago:2005",
        externalSubscriptionId: "pre-1",
        externalPaymentId: "557",
        occurredAt: "2027-01-10T10:00:00Z",
        kind: "payment.failed",
      },
      store,
    );
    expect(result).toBe("applied");
    expect(store.subscriptions.get("sub-1")!.status).toBe("pending");
    const payment = [...store.payments.values()][0]!;
    expect(payment.status).toBe("failed");
    expect(payment.paid_at).toBeNull();
  });

  it("refund.confirmed updates the payment row, keeps the subscription", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription({ status: "active" }));
    const payment = await store.insertPayment({
      subscription_id: "sub-1",
      provider: "mercado-pago",
      provider_payment_id: "555",
      amount_cents: 1990,
      currency: "BRL",
      status: "approved",
      paid_at: "2027-01-10T10:00:00Z",
      refunded_amount_cents: 0,
      provider_updated_at: "2027-01-10T10:00:00Z",
    });
    const result = await applyVerifiedEvent(
      {
        eventId: "mercadopago:2006",
        externalSubscriptionId: "pre-1",
        externalPaymentId: "555",
        occurredAt: "2027-01-20T10:00:00Z",
        kind: "refund.confirmed",
        amountCents: 1990,
        currency: "BRL",
        externalRefundId: "ref-1",
      },
      store,
    );
    expect(result).toBe("applied");
    expect(store.payments.get(payment.id)!).toMatchObject({
      status: "refunded",
      refunded_amount_cents: 1990,
    });
    expect(store.subscriptions.get("sub-1")!.status).toBe("active");
  });

  it("chargeback.confirmed suspends and records the refunded amount", async () => {
    const store = new MemoryStore();
    store.subscriptions.set("sub-1", subscription({ status: "active" }));
    const payment = await store.insertPayment({
      subscription_id: "sub-1",
      provider: "mercado-pago",
      provider_payment_id: "555",
      amount_cents: 1990,
      currency: "BRL",
      status: "approved",
      paid_at: "2027-01-10T10:00:00Z",
      refunded_amount_cents: 0,
      provider_updated_at: "2027-01-10T10:00:00Z",
    });
    const result = await applyVerifiedEvent(
      {
        eventId: "mercadopago:2007",
        externalSubscriptionId: "cv-abcdef12-k3j9x2",
        externalPaymentId: "555",
        occurredAt: "2027-01-25T10:00:00Z",
        kind: "chargeback.confirmed",
        amountCents: 1990,
        currency: "BRL",
      },
      store,
    );
    expect(result).toBe("applied");
    expect(store.subscriptions.get("sub-1")!.status).toBe("suspended");
    expect(store.payments.get(payment.id)!.refunded_amount_cents).toBe(1990);
  });
});
