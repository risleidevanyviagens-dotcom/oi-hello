import { createFileRoute } from "@tanstack/react-router";
import {
  createWebhookRateLimiter,
  clientIpFromHeaders,
} from "../../../lib/webhook-rate-limit.server";

// Limite de taxa da rota do webhook: 20 avisos por minuto por IP. Instância
// única no nível do módulo (uma por isolado do Worker). O pedido negado
// volta 429 sem tocar no provedor nem no livro-caixa.

// Webhook do Mercado Pago: recebe a notificação com o corpo cru (bytes) e
// entrega a `processPaymentWebhook`, que confere a assinatura HMAC antes de
// confiar no corpo e só então aplica o evento no livro-caixa.
//
// POST -> 200 (applied/duplicate/review), 400 (corpo inválido),
//         401 (assinatura inválida), 429 (limite de taxa por IP),
//         503 (provedor/ledger indisponível, Mercado Pago retenta).
// GET -> 405.

const webhookRateLimiter = createWebhookRateLimiter(20, 60_000);

export const Route = createFileRoute("/api/webhooks/mercado-pago")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!webhookRateLimiter.check(clientIpFromHeaders(request.headers), Date.now())) {
          return Response.json({ result: "rate_limited" }, { status: 429 });
        }
        const { configuredPaymentProvider, processPaymentWebhook } =
          await import("../../../lib/payments.server");
        const { commercialLedger } = await import("../../../lib/commercial-ledger.server");
        const raw = new Uint8Array(await request.arrayBuffer());
        const { status, result } = await processPaymentWebhook(
          raw,
          request.headers,
          configuredPaymentProvider(),
          commercialLedger,
        );
        return Response.json({ result }, { status });
      },
      GET: () =>
        new Response("Método não permitido.", {
          status: 405,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        }),
    },
  },
});
