import { describe, it, expect, vi, afterEach } from "vitest";
import { createHmac } from "node:crypto";
import {
  MercadoPagoProvider,
  configuredPaymentProvider,
  processPaymentWebhook,
} from "../lib/payments.server";
import type { CheckoutOrder, PaymentLedger } from "../lib/payments.server";

const ACCESS_TOKEN = "TEST-access-token";
const WEBHOOK_SECRET = "webhook-secret";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function signatureHeaders(dataId: string, requestId = "req-1") {
  const ts = "1700000000";
  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const v1 = createHmac("sha256", WEBHOOK_SECRET).update(manifest).digest("hex");
  const headers = new Headers();
  headers.set("x-signature", `ts=${ts},v1=${v1}`);
  headers.set("x-request-id", requestId);
  return headers;
}

function webhookBody(type: string, dataId: string, id = 123) {
  return new TextEncoder().encode(
    JSON.stringify({ id, type, action: "created", data: { id: dataId } }),
  );
}

const order: CheckoutOrder = {
  reference: "cv-abcdef12-k3j9x2",
  userId: "user-1",
  planId: "basico",
  amountCents: 1990,
  currency: "BRL",
  method: "card",
  interval: "monthly",
  payerEmail: "artesã@exemplo.com",
};

function providerWith(fetchFn: (input: string, init?: RequestInit) => Promise<Response>) {
  return new MercadoPagoProvider({
    accessToken: ACCESS_TOKEN,
    webhookSecret: WEBHOOK_SECRET,
    fetchFn: fetchFn as unknown as typeof fetch,
  });
}

const ORIGINAL_ACCESS_TOKEN = process.env["MERCADO_PAGO_ACCESS_TOKEN"];
const ORIGINAL_WEBHOOK_SECRET = process.env["MERCADO_PAGO_WEBHOOK_SECRET"];

// Bun's test runner does not provide vi.stubEnv/vi.unstubAllEnvs, so the
// environment is saved and restored directly on process.env.
afterEach(() => {
  if (ORIGINAL_ACCESS_TOKEN === undefined) {
    delete process.env["MERCADO_PAGO_ACCESS_TOKEN"];
  } else {
    process.env["MERCADO_PAGO_ACCESS_TOKEN"] = ORIGINAL_ACCESS_TOKEN;
  }
  if (ORIGINAL_WEBHOOK_SECRET === undefined) {
    delete process.env["MERCADO_PAGO_WEBHOOK_SECRET"];
  } else {
    process.env["MERCADO_PAGO_WEBHOOK_SECRET"] = ORIGINAL_WEBHOOK_SECRET;
  }
});

describe("MercadoPagoProvider.createCheckout", () => {
  it("creates a pending preapproval and returns init_point", async () => {
    const seen: { url: string; init?: RequestInit }[] = [];
    const provider = providerWith(async (url, init) => {
      seen.push({ url, init });
      return jsonResponse({
        id: "2c938084726fca480172750000000000",
        init_point: "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=abc",
        status: "pending",
      });
    });
    const result = await provider.createCheckout(order, "key-1");
    expect(result).toEqual({
      externalId: "2c938084726fca480172750000000000",
      url: "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=abc",
    });
    expect(seen).toHaveLength(1);
    expect(seen[0]?.url).toBe("https://api.mercadopago.com/preapproval");
    const body = JSON.parse(String(seen[0]?.init?.body)) as Record<string, unknown>;
    expect(body["status"]).toBe("pending");
    expect(body["payer_email"]).toBe("artesã@exemplo.com");
    expect(body["external_reference"]).toBe("cv-abcdef12-k3j9x2");
    expect(body["reason"]).toBe("Plano Básico — Criarte Vendas");
    expect(body["auto_recurring"]).toEqual({
      frequency: 1,
      frequency_type: "months",
      transaction_amount: 19.9,
      currency_id: "BRL",
    });
    const auth = (seen[0]?.init?.headers as Record<string, string>)["Authorization"];
    expect(auth).toBe(`Bearer ${ACCESS_TOKEN}`);
  });

  it("sends only the Webhooks format in notification_url (source_news=webhooks)", async () => {
    const seen: { url: string; init?: RequestInit }[] = [];
    const provider = new MercadoPagoProvider({
      accessToken: ACCESS_TOKEN,
      webhookSecret: WEBHOOK_SECRET,
      notificationUrl: "https://app.exemplo.com/api/webhooks/mercado-pago",
      fetchFn: (async (url: string, init?: RequestInit) => {
        seen.push({ url, init });
        return jsonResponse({
          id: "2c938084726fca480172750000000000",
          init_point: "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=abc",
          status: "pending",
        });
      }) as unknown as typeof fetch,
    });
    await provider.createCheckout(order, "key-1");
    const body = JSON.parse(String(seen[0]?.init?.body)) as Record<string, unknown>;
    expect(body["notification_url"]).toBe(
      "https://app.exemplo.com/api/webhooks/mercado-pago?source_news=webhooks",
    );
  });

  it("appends source_news with & when the notification URL already has a query", async () => {
    const seen: { url: string; init?: RequestInit }[] = [];
    const provider = new MercadoPagoProvider({
      accessToken: ACCESS_TOKEN,
      webhookSecret: WEBHOOK_SECRET,
      notificationUrl: "https://app.exemplo.com/hook?x=1",
      fetchFn: (async (url: string, init?: RequestInit) => {
        seen.push({ url, init });
        return jsonResponse({
          id: "2c938084726fca480172750000000000",
          init_point: "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=abc",
          status: "pending",
        });
      }) as unknown as typeof fetch,
    });
    await provider.createCheckout(order, "key-1");
    const body = JSON.parse(String(seen[0]?.init?.body)) as Record<string, unknown>;
    expect(body["notification_url"]).toBe("https://app.exemplo.com/hook?x=1&source_news=webhooks");
  });

  it("omits notification_url when none is configured", async () => {
    const seen: { url: string; init?: RequestInit }[] = [];
    const provider = providerWith(async (url, init) => {
      seen.push({ url, init });
      return jsonResponse({
        id: "2c938084726fca480172750000000000",
        init_point: "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=abc",
        status: "pending",
      });
    });
    await provider.createCheckout(order, "key-1");
    const body = JSON.parse(String(seen[0]?.init?.body)) as Record<string, unknown>;
    expect("notification_url" in body).toBe(false);
  });

  it("requires the payer email", async () => {
    const provider = providerWith(async () => jsonResponse({}));
    await expect(
      provider.createCheckout({ ...order, payerEmail: undefined }, "key-1"),
    ).rejects.toThrow("E-mail do assinante obrigatório.");
  });

  it("rejects an invalid checkout reference", async () => {
    const provider = providerWith(async () => jsonResponse({}));
    await expect(
      provider.createCheckout({ ...order, reference: "inválido com espaços" }, "key-1"),
    ).rejects.toThrow("Referência do pedido inválida.");
  });

  it("throws on a Mercado Pago error without leaking the token", async () => {
    const provider = providerWith(async () =>
      jsonResponse({ message: "invalid payer email" }, 400),
    );
    await expect(provider.createCheckout(order, "key-1")).rejects.toThrow(
      "Mercado Pago (400): invalid payer email",
    );
  });
});

describe("MercadoPagoProvider lifecycle", () => {
  it("cancels with PUT status canceled", async () => {
    const seen: { url: string; init?: RequestInit }[] = [];
    const provider = providerWith(async (url, init) => {
      seen.push({ url, init });
      return jsonResponse({ id: "pre-1", status: "canceled" });
    });
    await provider.cancelSubscription("pre-1", "cancel-1");
    expect(seen[0]?.url).toBe("https://api.mercadopago.com/preapproval/pre-1");
    expect(seen[0]?.init?.method).toBe("PUT");
    expect(JSON.parse(String(seen[0]?.init?.body))).toEqual({ status: "canceled" });
  });

  it("refunds with the idempotency key and decimal amount", async () => {
    const seen: { url: string; init?: RequestInit }[] = [];
    const provider = providerWith(async (url, init) => {
      seen.push({ url, init });
      return jsonResponse({ id: "ref-1", status: "approved" });
    });
    await provider.refund("pay-1", 1990, "refund-1");
    expect(seen[0]?.url).toBe("https://api.mercadopago.com/v1/payments/pay-1/refunds");
    expect(seen[0]?.init?.method).toBe("POST");
    expect(JSON.parse(String(seen[0]?.init?.body))).toEqual({ amount: 19.9 });
    // Headers são normalizados para minúsculas por `Headers` dentro de `mp()`.
    expect((seen[0]?.init?.headers as Record<string, string>)["x-idempotency-key"]).toBe(
      "refund-1",
    );
  });

  it("returns the checkout URL again while pending, null otherwise", async () => {
    const provider = providerWith(async () =>
      jsonResponse({ id: "pre-1", status: "pending", init_point: "https://mp/checkout" }),
    );
    expect(await provider.getCheckoutUrl?.("pre-1")).toBe("https://mp/checkout");
    const authorized = providerWith(async () =>
      jsonResponse({ id: "pre-1", status: "authorized" }),
    );
    expect(await authorized.getCheckoutUrl?.("pre-1")).toBeNull();
  });
});

describe("MercadoPagoProvider.verifyWebhook", () => {
  function providerForResources(
    resources: Record<string, unknown>,
    webhookSecret: string | null = WEBHOOK_SECRET,
  ) {
    return new MercadoPagoProvider({
      accessToken: ACCESS_TOKEN,
      webhookSecret,
      fetchFn: (async (url: string) => {
        const path = url.replace("https://api.mercadopago.com", "");
        const resource = resources[path];
        if (resource === undefined) return jsonResponse({ message: "not found" }, 404);
        return jsonResponse(resource);
      }) as unknown as typeof fetch,
    });
  }

  it("accepts a valid subscription_preapproval notification", async () => {
    const provider = providerForResources({
      "/preapproval/pre-1": {
        id: "pre-1",
        status: "authorized",
        last_modified: "2027-01-01T00:00:00Z",
      },
    });
    const event = await provider.verifyWebhook(
      webhookBody("subscription_preapproval", "pre-1"),
      signatureHeaders("pre-1"),
    );
    expect(event).toMatchObject({
      kind: "subscription.authorized",
      externalSubscriptionId: "pre-1",
    });
  });

  it("maps a canceled preapproval to subscription.cancelled", async () => {
    const provider = providerForResources({
      "/preapproval/pre-1": {
        id: "pre-1",
        status: "canceled",
        last_modified: "2027-01-02T00:00:00Z",
      },
    });
    const event = await provider.verifyWebhook(
      webhookBody("subscription_preapproval", "pre-1"),
      signatureHeaders("pre-1"),
    );
    expect(event).toMatchObject({
      kind: "subscription.cancelled",
      externalSubscriptionId: "pre-1",
    });
  });

  it("maps an approved authorized payment to payment.confirmed", async () => {
    const provider = providerForResources({
      "/authorized_payments/inv-1": {
        id: 100,
        preapproval_id: "pre-1",
        transaction_amount: 19.9,
        currency_id: "BRL",
        date_created: "2027-01-01T00:00:00Z",
        payment: { id: 555, status: "approved" },
      },
    });
    const event = await provider.verifyWebhook(
      webhookBody("subscription_authorized_payment", "inv-1"),
      signatureHeaders("inv-1"),
    );
    expect(event).toMatchObject({
      kind: "payment.confirmed",
      externalSubscriptionId: "pre-1",
      externalPaymentId: "555",
      amountCents: 1990,
      currency: "BRL",
    });
  });

  it("maps a rejected authorized payment to payment.failed", async () => {
    const provider = providerForResources({
      "/authorized_payments/inv-2": {
        id: 101,
        preapproval_id: "pre-1",
        transaction_amount: "19.90",
        currency_id: "BRL",
        date_created: "2027-01-01T00:00:00Z",
        payment: { id: 556, status: "rejected" },
      },
    });
    const event = await provider.verifyWebhook(
      webhookBody("subscription_authorized_payment", "inv-2"),
      signatureHeaders("inv-2"),
    );
    expect(event).toMatchObject({
      kind: "payment.failed",
      externalSubscriptionId: "pre-1",
      externalPaymentId: "556",
    });
  });

  it("rejects a forged signature", async () => {
    const provider = providerForResources({
      "/preapproval/pre-1": { id: "pre-1", status: "authorized" },
    });
    const headers = new Headers();
    headers.set("x-signature", "ts=1700000000,v1=00000000000000000000000000000000");
    headers.set("x-request-id", "req-1");
    await expect(
      provider.verifyWebhook(webhookBody("subscription_preapproval", "pre-1"), headers),
    ).rejects.toThrow("Assinatura da notificação inválida.");
  });

  // Sem segredo de webhook (modo "api-lookup", o caso desta aplicação de
  // Assinaturas, cujo painel não gera segredo): o aviso vale só como gatilho
  // e a verdade vem da busca do recurso na API — a assinatura HMAC nem é
  // conferida, porque não há segredo para conferir.
  it("accepts a notification by API lookup when no webhook secret is configured", async () => {
    const provider = providerForResources(
      {
        "/preapproval/pre-1": {
          id: "pre-1",
          status: "authorized",
          last_modified: "2027-01-01T00:00:00Z",
        },
      },
      null,
    );
    const event = await provider.verifyWebhook(
      webhookBody("subscription_preapproval", "pre-1"),
      new Headers(),
    );
    expect(event).toMatchObject({
      kind: "subscription.authorized",
      externalSubscriptionId: "pre-1",
    });
  });

  it("ignores a forged signature in API-lookup mode and trusts only the fetched resource", async () => {
    const provider = providerForResources(
      {
        "/preapproval/pre-1": {
          id: "pre-1",
          status: "canceled",
          last_modified: "2027-01-02T00:00:00Z",
        },
      },
      null,
    );
    const headers = new Headers();
    headers.set("x-signature", "ts=1,v1=00");
    const event = await provider.verifyWebhook(
      webhookBody("subscription_preapproval", "pre-1"),
      headers,
    );
    expect(event).toMatchObject({
      kind: "subscription.cancelled",
      externalSubscriptionId: "pre-1",
    });
  });

  it("fails the lookup when the resource does not exist, so a forged id changes nothing", async () => {
    const provider = providerForResources({}, null);
    await expect(
      provider.verifyWebhook(
        webhookBody("subscription_preapproval", "pre-inexistente"),
        new Headers(),
      ),
    ).rejects.toThrow("Mercado Pago (404)");
  });

  it("rejects an unknown notification type", async () => {
    const provider = providerForResources({});
    await expect(
      provider.verifyWebhook(webhookBody("unknown_topic", "x-1"), signatureHeaders("x-1")),
    ).rejects.toThrow("não suportado");
  });

  it("maps an approved payment topic by external reference", async () => {
    const provider = providerForResources({
      "/v1/payments/pay-9": {
        id: 999,
        status: "approved",
        transaction_amount: 19.9,
        currency_id: "BRL",
        date_approved: "2027-01-01T00:00:00Z",
        external_reference: "cv-abcdef12-k3j9x2",
      },
    });
    const event = await provider.verifyWebhook(
      webhookBody("payment", "pay-9"),
      signatureHeaders("pay-9"),
    );
    expect(event).toMatchObject({
      kind: "payment.confirmed",
      externalSubscriptionId: "cv-abcdef12-k3j9x2",
      externalPaymentId: "999",
      amountCents: 1990,
    });
  });
});

describe("MercadoPagoProvider webhook verification mode", () => {
  it("is hmac with a webhook secret and api-lookup without one", () => {
    const withSecret = new MercadoPagoProvider({
      accessToken: ACCESS_TOKEN,
      webhookSecret: WEBHOOK_SECRET,
    });
    expect(withSecret.webhookVerification).toBe("hmac");
    const withoutSecret = new MercadoPagoProvider({
      accessToken: ACCESS_TOKEN,
      webhookSecret: null,
    });
    expect(withoutSecret.webhookVerification).toBe("api-lookup");
  });
});

describe("configuredPaymentProvider", () => {
  it("returns null without an access token", () => {
    delete process.env["MERCADO_PAGO_ACCESS_TOKEN"];
    expect(configuredPaymentProvider()).toBeNull();
  });

  it("returns the Mercado Pago provider with a token", () => {
    process.env["MERCADO_PAGO_ACCESS_TOKEN"] = "TEST-token";
    process.env["MERCADO_PAGO_WEBHOOK_SECRET"] = "secret";
    const provider = configuredPaymentProvider();
    expect(provider?.id).toBe("mercado-pago");
    expect(provider?.capabilities).toEqual({
      pix: false,
      card: true,
      recurringPix: false,
      recurringCard: true,
      refunds: true,
      coupons: true,
    });
  });
});

describe("processPaymentWebhook with Mercado Pago", () => {
  it("returns 200 applied for a verified notification", async () => {
    const provider = new MercadoPagoProvider({
      accessToken: ACCESS_TOKEN,
      webhookSecret: WEBHOOK_SECRET,
      fetchFn: (async () =>
        jsonResponse({
          id: "pre-1",
          status: "authorized",
          last_modified: "2027-01-01T00:00:00Z",
        })) as unknown as typeof fetch,
    });
    const ledger: PaymentLedger = {
      applyVerifiedEvent: vi.fn(async () => "applied" as const),
    };
    const result = await processPaymentWebhook(
      webhookBody("subscription_preapproval", "pre-1"),
      signatureHeaders("pre-1"),
      provider,
      ledger,
    );
    expect(result).toEqual({ status: 200, result: "applied" });
  });

  it("forwards signatureVerified false to the ledger in API-lookup mode", async () => {
    const provider = new MercadoPagoProvider({
      accessToken: ACCESS_TOKEN,
      webhookSecret: null,
      fetchFn: (async () =>
        jsonResponse({
          id: "pre-1",
          status: "authorized",
          last_modified: "2027-01-01T00:00:00Z",
        })) as unknown as typeof fetch,
    });
    const ledger: PaymentLedger = {
      applyVerifiedEvent: vi.fn(async () => "applied" as const),
    };
    const result = await processPaymentWebhook(
      webhookBody("subscription_preapproval", "pre-1"),
      new Headers(),
      provider,
      ledger,
    );
    expect(result).toEqual({ status: 200, result: "applied" });
    expect(ledger.applyVerifiedEvent).toHaveBeenCalledWith("mercado-pago", expect.anything(), {
      signatureVerified: false,
    });
  });

  it("forwards signatureVerified true to the ledger in HMAC mode", async () => {
    const provider = new MercadoPagoProvider({
      accessToken: ACCESS_TOKEN,
      webhookSecret: WEBHOOK_SECRET,
      fetchFn: (async () =>
        jsonResponse({
          id: "pre-1",
          status: "authorized",
          last_modified: "2027-01-01T00:00:00Z",
        })) as unknown as typeof fetch,
    });
    const ledger: PaymentLedger = {
      applyVerifiedEvent: vi.fn(async () => "applied" as const),
    };
    const result = await processPaymentWebhook(
      webhookBody("subscription_preapproval", "pre-1"),
      signatureHeaders("pre-1"),
      provider,
      ledger,
    );
    expect(result).toEqual({ status: 200, result: "applied" });
    expect(ledger.applyVerifiedEvent).toHaveBeenCalledWith("mercado-pago", expect.anything(), {
      signatureVerified: true,
    });
  });

  it("returns 401 for a forged notification before the ledger", async () => {
    const provider = new MercadoPagoProvider({
      accessToken: ACCESS_TOKEN,
      webhookSecret: WEBHOOK_SECRET,
      fetchFn: (async () => jsonResponse({})) as unknown as typeof fetch,
    });
    const ledger: PaymentLedger = {
      applyVerifiedEvent: vi.fn(async () => "applied" as const),
    };
    const headers = new Headers();
    headers.set("x-signature", "ts=1,v1=00");
    const result = await processPaymentWebhook(
      webhookBody("subscription_preapproval", "pre-1"),
      headers,
      provider,
      ledger,
    );
    expect(result.status).toBe(401);
    expect(ledger.applyVerifiedEvent).not.toHaveBeenCalled();
  });
});

// Regressão (teste ao vivo 10/12/2026): no Cloudflare Workers, o `fetch`
// nativo lança "Illegal invocation" quando chamado como método de um objeto
// (`this.fetchFn(...)`), porque o `this` deixa de ser o global. Em Node/Bun
// isso funciona, por isso os testes locais não pegavam o erro — o botão
// "Assinar plano básico" falhava só na prévia. O provedor deve chamar o
// `fetch` padrão com o `this` global (amarrado no construtor).
describe("MercadoPagoProvider default fetch (Cloudflare Workers)", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("calls the default fetch with the global `this` (not the provider)", async () => {
    globalThis.fetch = async function (this: unknown) {
      // Se o `this` for a instância do provedor (e não o global), o `fetch`
      // nativo do Cloudflare Workers lança "Illegal invocation".
      expect(this).toBe(globalThis);
      return jsonResponse({
        id: "2c938084726fca480172750000000000",
        init_point: "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=abc",
        status: "pending",
      });
    } as unknown as typeof fetch;
    // Sem fetchFn: usa o `fetch` padrão, como em produção.
    const provider = new MercadoPagoProvider({
      accessToken: ACCESS_TOKEN,
      webhookSecret: WEBHOOK_SECRET,
    });
    const result = await provider.createCheckout(order, "key-1");
    expect(result.url).toContain("mercadopago.com.br");
  });
});

describe("MercadoPagoProvider.fetchSubscriptionEvent", () => {
  function providerForSync(resources: Record<string, unknown>) {
    const seen: string[] = [];
    const provider = new MercadoPagoProvider({
      accessToken: ACCESS_TOKEN,
      webhookSecret: null,
      fetchFn: (async (url: string) => {
        seen.push(url);
        const path = url.replace("https://api.mercadopago.com", "");
        const resource = resources[path];
        if (resource === undefined) return jsonResponse({ message: "not found" }, 404);
        return jsonResponse(resource);
      }) as unknown as typeof fetch,
    });
    return { provider, seen };
  }

  const searchUrl =
    "/authorized_payments/search?preapproval_id=pre-1&sort=date_created&criteria=desc";

  function invoice(overrides: Record<string, unknown> = {}) {
    return {
      id: 9,
      preapproval_id: "pre-1",
      transaction_amount: 19.9,
      currency_id: "BRL",
      date_created: "2027-01-01T00:00:00Z",
      payment: { id: 555, status: "approved" },
      ...overrides,
    };
  }

  it("maps a canceled preapproval to subscription.cancelled with a sync eventId", async () => {
    const { provider } = providerForSync({
      "/preapproval/pre-1": {
        id: "pre-1",
        status: "canceled",
        last_modified: "2027-01-02T00:00:00Z",
      },
    });
    const event = await provider.fetchSubscriptionEvent("pre-1");
    expect(event).toMatchObject({
      eventId: "mercadopago:sync-preapproval:pre-1",
      kind: "subscription.cancelled",
      externalSubscriptionId: "pre-1",
    });
  });

  it("maps a paused preapproval to subscription.paused with a sync eventId", async () => {
    const { provider } = providerForSync({
      "/preapproval/pre-1": {
        id: "pre-1",
        status: "paused",
        last_modified: "2027-01-02T00:00:00Z",
      },
    });
    const event = await provider.fetchSubscriptionEvent("pre-1");
    expect(event).toMatchObject({
      eventId: "mercadopago:sync-preapproval:pre-1",
      kind: "subscription.paused",
      externalSubscriptionId: "pre-1",
    });
  });

  it("returns null for a pending preapproval without searching invoices", async () => {
    const { provider, seen } = providerForSync({
      "/preapproval/pre-1": { id: "pre-1", status: "pending" },
    });
    expect(await provider.fetchSubscriptionEvent("pre-1")).toBeNull();
    expect(seen).toHaveLength(1);
  });

  it("maps the latest approved invoice to payment.confirmed", async () => {
    const { provider, seen } = providerForSync({
      "/preapproval/pre-1": {
        id: "pre-1",
        status: "authorized",
        last_modified: "2027-01-01T00:00:00Z",
      },
      [searchUrl]: { results: [invoice()] },
      "/authorized_payments/9": invoice(),
    });
    const event = await provider.fetchSubscriptionEvent("pre-1");
    expect(event).toMatchObject({
      eventId: "mercadopago:sync-authorized-payment:9",
      kind: "payment.confirmed",
      externalSubscriptionId: "pre-1",
      externalPaymentId: "555",
      amountCents: 1990,
      currency: "BRL",
    });
    expect(seen).toContain(`https://api.mercadopago.com${searchUrl}`);
    expect(seen).toContain("https://api.mercadopago.com/authorized_payments/9");
  });

  it("maps a rejected invoice to payment.failed", async () => {
    const { provider } = providerForSync({
      "/preapproval/pre-1": { id: "pre-1", status: "authorized" },
      [searchUrl]: {
        results: [invoice({ payment: { id: 556, status: "rejected" } })],
      },
      "/authorized_payments/9": invoice({ payment: { id: 556, status: "rejected" } }),
    });
    const event = await provider.fetchSubscriptionEvent("pre-1");
    expect(event).toMatchObject({
      eventId: "mercadopago:sync-authorized-payment:9",
      kind: "payment.failed",
      externalSubscriptionId: "pre-1",
      externalPaymentId: "556",
    });
  });

  it("returns null when the latest invoice payment is still pending", async () => {
    const { provider, seen } = providerForSync({
      "/preapproval/pre-1": { id: "pre-1", status: "authorized" },
      [searchUrl]: {
        results: [invoice({ payment: { id: 557, status: "pending" } })],
      },
    });
    expect(await provider.fetchSubscriptionEvent("pre-1")).toBeNull();
    expect(seen).not.toContain("https://api.mercadopago.com/authorized_payments/9");
  });

  it("returns null when there is no invoice", async () => {
    const { provider } = providerForSync({
      "/preapproval/pre-1": { id: "pre-1", status: "authorized" },
      [searchUrl]: { results: [] },
    });
    expect(await provider.fetchSubscriptionEvent("pre-1")).toBeNull();
  });

  it("returns null when the invoice has no final result on the re-fetch", async () => {
    const { provider } = providerForSync({
      "/preapproval/pre-1": { id: "pre-1", status: "authorized" },
      [searchUrl]: { results: [invoice()] },
      "/authorized_payments/9": invoice({ payment: { id: 555, status: "pending" } }),
    });
    expect(await provider.fetchSubscriptionEvent("pre-1")).toBeNull();
  });
});
