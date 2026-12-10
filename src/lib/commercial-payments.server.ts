// DEPRECADO — não usar em código novo.
//
// Este arquivo existia como um segundo adaptador de pagamento (só com
// `configuredPaymentProvider()` retornando null). O adaptador canônico é
// `./payments.server` (Mercado Pago, com `MercadoPagoProvider`). Não criar um
// terceiro adaptador: importar sempre de lá. Este arquivo só reexporta o
// canônico para não quebrar imports antigos.
export { configuredPaymentProvider, processPaymentWebhook } from "./payments.server";
export type {
  CheckoutOrder,
  PaymentEvent,
  PaymentLedger,
  PaymentMethod,
  PaymentProvider,
} from "./payments.server";
