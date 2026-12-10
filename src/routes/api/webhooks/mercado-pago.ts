import { createFileRoute } from "@tanstack/react-router";

// Webhook do Mercado Pago: recebe a notificação com o corpo cru (bytes) e
// entrega a `processPaymentWebhook`, que confere a assinatura HMAC antes de
// confiar no corpo e só então aplica o evento no livro-caixa.
//
// POST -> 200 (applied/duplicate/review), 400 (corpo inválido),
//         401 (assinatura inválida), 503 (provedor/ledger indisponível,
//         Mercado Pago retenta). GET -> 405.

export const Route = createFileRoute("/api/webhooks/mercado-pago")({
  server: {
    handlers: {
      POST: async ({ request }) => {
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
