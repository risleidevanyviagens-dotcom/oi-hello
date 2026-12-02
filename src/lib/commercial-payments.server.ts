export type PaymentEvent = {
  eventId: string;
  subscriptionId: string;
  paymentId: string;
  status: "paid" | "failed" | "refunded" | "chargeback";
  amountCents: number;
  currency: "BRL";
  occurredAt: string;
};

// A future adapter must authenticate webhooks before returning a normalized event.
export interface PaymentProvider {
  verifyWebhook(rawBody: string, signature: string): Promise<PaymentEvent>;
}

// No provider is authorized. Never accept an unsigned event or initiate a charge.
export function configuredPaymentProvider(): PaymentProvider | null {
  return null;
}
