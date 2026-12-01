import { z } from "zod";
const id = z.string().trim().min(1).max(200);
const cents = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export const paymentEventSchema = z
  .object({
    eventId: id,
    externalSubscriptionId: id,
    externalPaymentId: id.optional(),
    checkoutReference: id.optional(),
    occurredAt: z.iso.datetime({ offset: true }),
    kind: z.enum([
      "payment.confirmed",
      "payment.failed",
      "subscription.cancelled",
      "refund.confirmed",
      "chargeback.confirmed",
    ]),
    amountCents: cents.optional(),
    currency: z.literal("BRL").optional(),
    periodStart: z.iso.datetime({ offset: true }).optional(),
    periodEnd: z.iso.datetime({ offset: true }).optional(),
    externalRefundId: id.optional(),
  })
  .strict()
  .superRefine((e, c) => {
    if (
      e.kind === "payment.confirmed" ||
      e.kind === "refund.confirmed" ||
      e.kind === "chargeback.confirmed"
    ) {
      if (!e.externalPaymentId || !e.amountCents || !e.currency)
        c.addIssue({ code: "custom", message: "Transação financeira incompleta." });
    }
    if (
      e.kind === "payment.confirmed" &&
      (!e.periodStart || !e.periodEnd || Date.parse(e.periodStart) >= Date.parse(e.periodEnd))
    )
      c.addIssue({ code: "custom", message: "Período inválido." });
    if (e.kind === "refund.confirmed" && !e.externalRefundId)
      c.addIssue({ code: "custom", message: "Identificador do reembolso obrigatório." });
  });
export type PaymentEvent = z.infer<typeof paymentEventSchema>;
export type PaymentMethod = "pix" | "card";
export type CheckoutOrder = {
  reference: string;
  userId: string;
  planId: string;
  amountCents: number;
  currency: "BRL";
  method: PaymentMethod;
  interval: "monthly" | "quarterly" | "semiannual" | "annual";
};
export interface PaymentProvider {
  readonly id: string;
  readonly capabilities: {
    pix: boolean;
    card: boolean;
    recurringPix: boolean;
    recurringCard: boolean;
    refunds: boolean;
    coupons: boolean;
  };
  // Orders are persisted and priced by trusted server code before checkout.
  createCheckout(
    order: CheckoutOrder,
    idempotencyKey: string,
  ): Promise<{ externalId: string; url: string }>;
  cancelSubscription(externalId: string, idempotencyKey: string): Promise<void>;
  refund(externalPaymentId: string, amountCents: number, idempotencyKey: string): Promise<void>;
  // Verify authenticity using raw bytes and provider-specific credentials BEFORE normalizing.
  verifyWebhook(raw: Uint8Array, headers: Headers): Promise<unknown>;
}
export interface PaymentLedger {
  // One DB transaction: dedupe provider/event and payment/refund IDs, match trusted order
  // and subscription, reconcile chronology and amount/currency, persist event and entitlement.
  // Never extend access twice or replace unrelated manual access.
  applyVerifiedEvent(
    providerId: string,
    event: PaymentEvent,
  ): Promise<"applied" | "duplicate" | "review">;
}
export function configuredPaymentProvider(): PaymentProvider | null {
  return null;
}
export async function processPaymentWebhook(
  raw: Uint8Array,
  headers: Headers,
  provider: PaymentProvider | null,
  ledger: PaymentLedger | null,
) {
  if (!provider || !ledger) return { status: 503 as const, result: "unavailable" };
  if (raw.byteLength === 0 || raw.byteLength > 1024 * 1024)
    return { status: 400 as const, result: "invalid" };
  let verified: unknown;
  try {
    verified = await provider.verifyWebhook(raw, headers);
  } catch {
    return { status: 401 as const, result: "unauthorized" };
  }
  const parsed = paymentEventSchema.safeParse(verified);
  if (!parsed.success) return { status: 400 as const, result: "invalid" };
  try {
    return {
      status: 200 as const,
      result: await ledger.applyVerifiedEvent(provider.id, parsed.data),
    };
  } catch {
    return { status: 503 as const, result: "retry" };
  }
}
