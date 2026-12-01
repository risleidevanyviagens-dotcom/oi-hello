import { describe, it, expect, vi } from "vitest";
import { processPaymentWebhook, paymentEventSchema } from "../lib/payments.server";
import type { PaymentProvider, PaymentLedger } from "../lib/payments.server";
import { discountedAmount, summarizePayments } from "../lib/payment-finance";
const event = {
  eventId: "event",
  externalSubscriptionId: "sub",
  externalPaymentId: "pay",
  kind: "payment.confirmed",
  occurredAt: "2027-01-01T00:00:00Z",
  amountCents: 1000,
  currency: "BRL",
  periodStart: "2027-01-01T00:00:00Z",
  periodEnd: "2027-02-01T00:00:00Z",
};
const provider: PaymentProvider = {
  id: "test",
  capabilities: {
    pix: true,
    card: true,
    recurringPix: false,
    recurringCard: true,
    refunds: true,
    coupons: true,
  },
  createCheckout: vi.fn(),
  cancelSubscription: vi.fn(),
  refund: vi.fn(),
  verifyWebhook: vi.fn(async () => event),
};
describe("Payments", () => {
  it("blocks unconfigured provider", async () => {
    expect(
      (await processPaymentWebhook(new Uint8Array([1]), new Headers(), null, null)).status,
    ).toBe(503);
  });
  it("rejects unauthenticated webhooks before ledger", async () => {
    const ledger: PaymentLedger = { applyVerifiedEvent: vi.fn(async () => "applied" as const) };
    expect(
      (
        await processPaymentWebhook(
          new Uint8Array([1]),
          new Headers(),
          {
            ...provider,
            verifyWebhook: async () => {
              throw Error("invalid");
            },
          },
          ledger,
        )
      ).status,
    ).toBe(401);
    expect(ledger.applyVerifiedEvent).not.toHaveBeenCalled();
  });
  it("passes duplicate outcome from transactional ledger", async () => {
    const ledger: PaymentLedger = { applyVerifiedEvent: vi.fn(async () => "duplicate" as const) };
    expect(
      (await processPaymentWebhook(new Uint8Array([1]), new Headers(), provider, ledger)).result,
    ).toBe("duplicate");
  });
  it("rejects invalid paid period", () => {
    expect(paymentEventSchema.safeParse({ ...event, periodEnd: event.periodStart }).success).toBe(
      false,
    );
  });
  it("calculates coupons and confirmed totals", () => {
    expect(discountedAmount(1001, { kind: "percent", value: 10 })).toBe(901);
    expect(
      summarizePayments([
        { id: "p", kind: "payment", status: "confirmed", amountCents: 1000, currency: "BRL" },
        { id: "r", kind: "refund", status: "confirmed", amountCents: 200, currency: "BRL" },
      ]).net,
    ).toBe(800);
  });
});
