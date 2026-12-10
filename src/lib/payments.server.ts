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
      "subscription.authorized",
      "subscription.paused",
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
  payerEmail?: string;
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
  // Como a autenticidade de um aviso foi estabelecida. "hmac" quando o
  // segredo do webhook está configurado (assinatura conferida antes de
  // confiar no aviso); "api-lookup" quando não há segredo e a verdade vem
  // da busca do recurso na API do provedor, nunca do corpo do aviso.
  // Opcional para não quebrar provedores de teste antigos; o provedor real
  // sempre declara o modo.
  readonly webhookVerification?: "hmac" | "api-lookup";
  // Orders are persisted and priced by trusted server code before checkout.
  createCheckout(
    order: CheckoutOrder,
    idempotencyKey: string,
  ): Promise<{ externalId: string; url: string }>;
  // Returns the checkout URL again while the subscription is still pending, else null.
  getCheckoutUrl?(externalId: string): Promise<string | null>;
  cancelSubscription(externalId: string, idempotencyKey: string): Promise<void>;
  refund(externalPaymentId: string, amountCents: number, idempotencyKey: string): Promise<void>;
  // Verify authenticity using raw bytes and provider-specific credentials BEFORE normalizing.
  verifyWebhook(raw: Uint8Array, headers: Headers): Promise<unknown>;
  // Consulta o estado atual da assinatura no provedor e devolve o evento
  // verificado correspondente, ou null quando ainda não há nada a aplicar
  // (assinatura ainda pendente ou pagamento sem resultado final). O evento
  // vem do recurso buscado na API, nunca de dados enviados pelo cliente.
  fetchSubscriptionEvent?(externalId: string): Promise<PaymentEvent | null>;
}
export interface PaymentLedger {
  // One DB transaction: dedupe provider/event and payment/refund IDs, match trusted order
  // and subscription, reconcile chronology and amount/currency, persist event and entitlement.
  // Never extend access twice or replace unrelated manual access.
  applyVerifiedEvent(
    providerId: string,
    event: PaymentEvent,
    // De onde veio a confiança no evento, só para a auditoria:
    // `signatureVerified: true` quando o HMAC do aviso foi conferido;
    // `false` quando a verificação foi por busca na API (sem segredo de
    // webhook). O padrão `true` preserva o comportamento dos chamadores
    // antigos; o caminho do webhook sempre passa o modo real.
    options?: { signatureVerified?: boolean },
  ): Promise<"applied" | "duplicate" | "review">;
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
      result: await ledger.applyVerifiedEvent(provider.id, parsed.data, {
        // Só o modo "api-lookup" declara verificação sem HMAC; qualquer
        // outro caso (inclusive provedores antigos sem o campo) mantém o
        // comportamento histórico de registrar a assinatura como conferida.
        signatureVerified: provider.webhookVerification !== "api-lookup",
      }),
    };
  } catch {
    return { status: 503 as const, result: "retry" };
  }
}

// --- Mercado Pago (Assinaturas / PreApproval) ---
// Documentação oficial consultada em 10/12/2026 (API de Assinaturas e Webhooks):
// - Criar assinatura: POST https://api.mercadopago.com/preapproval
//   (sem plano: reason, external_reference, payer_email, auto_recurring, back_url,
//   status "pending" para o fluxo com redirecionamento ao init_point).
// - Consultar assinatura: GET /preapproval/{id}; cancelar/pausar: PUT /preapproval/{id}
//   com {"status": "canceled"} ou {"status": "paused"}.
// - Cobrança recorrente: GET /authorized_payments/{id}.
// - Reembolso: POST /v1/payments/{id}/refunds com X-Idempotency-Key.
// - Webhook: o cabeçalho x-signature traz "ts=...,v1=..."; v1 é o HMAC-SHA256 do
//   segredo do webhook sobre "id:{data.id};request-id:{x-request-id};ts:{ts};"
//   (partes ausentes são omitidas). A notificação só traz tipo e id do recurso;
//   o recurso é sempre buscado na API — nunca se confia só no corpo do aviso.
//   Sem segredo configurado (esta aplicação de Assinaturas: o painel do MP não
//   gera segredo para Assinaturas), o HMAC é pulado e a verificação é só a
//   busca na API (modo "api-lookup"); com segredo, o HMAC é obrigatório.
// - Para assinaturas, a URL de notificação é informada na criação da pré-aprovação
//   (notification_url), não no painel. Ela é opcional aqui e só é enviada quando
//   a variável MERCADO_PAGO_NOTIFICATION_URL estiver configurada (depois da
//   publicação do aplicativo, com a usuária).

const MERCADO_PAGO_API = "https://api.mercadopago.com";

const planReasons: Record<string, string> = {
  basico: "Plano Básico — Criarte Vendas",
};

const intervalRecurrence: Record<
  CheckoutOrder["interval"],
  { frequency: number; frequency_type: "months" }
> = {
  monthly: { frequency: 1, frequency_type: "months" },
  quarterly: { frequency: 3, frequency_type: "months" },
  semiannual: { frequency: 6, frequency_type: "months" },
  annual: { frequency: 12, frequency_type: "months" },
};

function toDecimalAmount(amountCents: number): number {
  return amountCents / 100;
}

function toCents(amount: unknown): number | null {
  const value = typeof amount === "string" ? Number(amount) : amount;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}

// O Mercado Pago manda os avisos de assinatura nos dois protocolos (IPN
// legado, sem assinatura e com formato diferente, e Webhooks) quando a URL
// não pede o formato. `source_news=webhooks` pede só o formato Webhooks e
// evita o ruído — e as retentativas — do IPN legado. Resolve no código para
// não pedir à usuária que mude o valor do Secret.
function withWebhooksOnly(url: string): string {
  if (url.includes("source_news=")) return url;
  return `${url}${url.includes("?") ? "&" : "?"}source_news=webhooks`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function addMonthsIso(iso: string, months: number): string {
  const date = new Date(iso);
  const next = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth() + months,
      date.getUTCDate(),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds(),
    ),
  );
  return next.toISOString();
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await globalThis.crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

type PreapprovalStatus = "pending" | "authorized" | "paused" | "canceled" | "unknown";

function normalizePreapprovalStatus(status: unknown): PreapprovalStatus {
  if (status === "pending" || status === "authorized" || status === "paused") return status;
  if (status === "canceled" || status === "cancelled") return "canceled";
  return "unknown";
}

export type MercadoPagoConfig = {
  accessToken: string;
  webhookSecret: string | null;
  notificationUrl?: string;
  backUrl?: string;
  fetchFn?: typeof fetch;
};

export class MercadoPagoProvider implements PaymentProvider {
  readonly id = "mercado-pago";
  readonly webhookVerification: "hmac" | "api-lookup";
  readonly capabilities = {
    pix: false,
    card: true,
    recurringPix: false,
    recurringCard: true,
    refunds: true,
    coupons: true,
  } as const;
  private readonly accessToken: string;
  private readonly webhookSecret: string | null;
  private readonly notificationUrl?: string;
  private readonly backUrl?: string;
  private readonly fetchFn: typeof fetch;

  constructor(config: MercadoPagoConfig) {
    if (!config.accessToken.trim()) throw Error("Access Token do Mercado Pago ausente.");
    this.accessToken = config.accessToken;
    this.webhookSecret = config.webhookSecret;
    // Sem segredo de webhook (caso desta aplicação de Assinaturas, cujo
    // painel não gera segredo), a verificação é por busca na API; com
    // segredo, a assinatura HMAC continua obrigatória.
    this.webhookVerification = config.webhookSecret ? "hmac" : "api-lookup";
    this.notificationUrl = config.notificationUrl;
    this.backUrl = config.backUrl;
    // O `fetch` nativo do Cloudflare Workers exige `this` global: chamá-lo
    // como método (`this.fetchFn(...)`) lança "Illegal invocation" no Worker
    // (em Node/Bun funciona, por isso os testes locais não pegavam o erro).
    // Amarrar ao global aqui protege todas as chamadas da API.
    this.fetchFn = config.fetchFn ?? globalThis.fetch.bind(globalThis);
  }

  private async mp(path: string, init: RequestInit): Promise<Record<string, unknown>> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.accessToken}`,
      "Content-Type": "application/json",
    };
    if (init.headers) {
      new Headers(init.headers).forEach((value, key) => {
        headers[key] = value;
      });
    }
    const response = await this.fetchFn(`${MERCADO_PAGO_API}${path}`, { ...init, headers });
    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message =
        isRecord(data) && typeof data.message === "string"
          ? data.message
          : `HTTP ${response.status}`;
      throw Error(`Mercado Pago (${response.status}): ${message}`);
    }
    if (!isRecord(data)) throw Error("Resposta inesperada do Mercado Pago.");
    return data;
  }

  async createCheckout(order: CheckoutOrder, _idempotencyKey: string) {
    if (order.currency !== "BRL") throw Error("Moeda não suportada.");
    if (!order.payerEmail?.trim()) throw Error("E-mail do assinante obrigatório.");
    if (!/^[A-Za-z0-9-_]{1,64}$/.test(order.reference))
      throw Error("Referência do pedido inválida.");
    const recurrence = intervalRecurrence[order.interval];
    const body: Record<string, unknown> = {
      reason: planReasons[order.planId] ?? "Assinatura Criarte Vendas",
      external_reference: order.reference,
      payer_email: order.payerEmail,
      auto_recurring: {
        frequency: recurrence.frequency,
        frequency_type: recurrence.frequency_type,
        transaction_amount: toDecimalAmount(order.amountCents),
        currency_id: "BRL",
      },
      status: "pending",
    };
    if (this.backUrl) body["back_url"] = this.backUrl;
    if (this.notificationUrl) body["notification_url"] = withWebhooksOnly(this.notificationUrl);
    const data = await this.mp("/preapproval", { method: "POST", body: JSON.stringify(body) });
    const externalId = typeof data["id"] === "string" ? data["id"] : String(data["id"] ?? "");
    const url = typeof data["init_point"] === "string" ? data["init_point"] : "";
    if (!externalId || !url) throw Error("Resposta incompleta do Mercado Pago.");
    return { externalId, url };
  }

  async getCheckoutUrl(externalId: string): Promise<string | null> {
    const data = await this.mp(`/preapproval/${encodeURIComponent(externalId)}`, {
      method: "GET",
    });
    if (data["status"] !== "pending") return null;
    return typeof data["init_point"] === "string" ? data["init_point"] : null;
  }

  // Sincronização por demanda: consulta o estado atual da assinatura no
  // Mercado Pago e devolve o evento verificado correspondente, ou null
  // quando ainda não há nada a aplicar (assinatura pendente ou pagamento
  // sem resultado final). O evento vem do recurso buscado na API, nunca de
  // dados enviados pelo cliente. O `eventId` usa o prefixo
  // `mercadopago:sync-...` (determinístico, diferente dos do webhook) para
  // dedupar repetições como "duplicate" sem colidir com as linhas do aviso.
  // Ressalva: o comportamento do endpoint `/authorized_payments/search`
  // (parâmetros preapproval_id/sort/criteria) precisa ser confirmado no
  // teste ao vivo. Se ele falhar, a sincronização falha de forma segura (a
  // server function devolve "unavailable") e a Minha Conta continua
  // mostrando "Aguardando confirmação".
  async fetchSubscriptionEvent(externalId: string): Promise<PaymentEvent | null> {
    const data = await this.mp(`/preapproval/${encodeURIComponent(externalId)}`, {
      method: "GET",
    });
    const status = normalizePreapprovalStatus(data["status"]);
    if (status === "unknown") throw Error("Status de assinatura desconhecido.");
    const occurredAt =
      typeof data["last_modified"] === "string" ? data["last_modified"] : new Date().toISOString();
    const id = typeof data["id"] === "string" ? data["id"] : String(data["id"] ?? externalId);
    if (status === "canceled") {
      return {
        eventId: `mercadopago:sync-preapproval:${id}`,
        externalSubscriptionId: id,
        occurredAt,
        kind: "subscription.cancelled",
      } as const;
    }
    if (status === "paused") {
      return {
        eventId: `mercadopago:sync-preapproval:${id}`,
        externalSubscriptionId: id,
        occurredAt,
        kind: "subscription.paused",
      } as const;
    }
    if (status === "pending") return null;
    // "authorized": buscar a fatura mais recente da assinatura.
    const search = await this.mp(
      `/authorized_payments/search?preapproval_id=${encodeURIComponent(externalId)}&sort=date_created&criteria=desc`,
      { method: "GET" },
    );
    const results = Array.isArray(search["results"]) ? search["results"] : [];
    const latest = results[0];
    if (!isRecord(latest)) return null;
    const invoiceId = latest["id"];
    if (typeof invoiceId !== "string" && typeof invoiceId !== "number") return null;
    const payment = isRecord(latest["payment"]) ? latest["payment"] : null;
    const paymentStatus = payment?.["status"];
    if (paymentStatus !== "approved" && paymentStatus !== "rejected") return null;
    try {
      // Rebusca a fatura pelo id (recurso autoritativo) e monta o evento.
      return await this.normalizeAuthorizedPayment(
        `mercadopago:sync-authorized-payment:${invoiceId}`,
        String(invoiceId),
      );
    } catch (error) {
      // O resultado mudou entre a busca e a leitura da fatura: ainda sem
      // resultado final — nada a aplicar por enquanto.
      if (
        error instanceof Error &&
        error.message === "Pagamento autorizado ainda sem resultado final."
      ) {
        return null;
      }
      throw error;
    }
  }

  async cancelSubscription(externalId: string, _idempotencyKey: string): Promise<void> {
    await this.mp(`/preapproval/${encodeURIComponent(externalId)}`, {
      method: "PUT",
      body: JSON.stringify({ status: "canceled" }),
    });
  }

  async refund(
    externalPaymentId: string,
    amountCents: number,
    idempotencyKey: string,
  ): Promise<void> {
    await this.mp(`/v1/payments/${encodeURIComponent(externalPaymentId)}/refunds`, {
      method: "POST",
      headers: { "X-Idempotency-Key": idempotencyKey },
      body: JSON.stringify({ amount: toDecimalAmount(amountCents) }),
    });
  }

  async verifyWebhook(raw: Uint8Array, headers: Headers): Promise<unknown> {
    const text = new TextDecoder().decode(raw);
    let body: unknown;
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      throw Error("Corpo da notificação inválido.");
    }
    if (!isRecord(body) || typeof body["type"] !== "string") throw Error("Notificação inválida.");
    const dataId = isRecord(body["data"]) ? body["data"]["id"] : undefined;
    const resourceId =
      typeof dataId === "string" || typeof dataId === "number" ? String(dataId) : "";
    if (!resourceId) throw Error("Notificação sem identificador do recurso.");
    if (this.webhookSecret) {
      // Com segredo configurado, a assinatura HMAC é obrigatória (falha
      // fechada): o aviso só vale depois de conferido.
      const signature = headers.get("x-signature") ?? "";
      const parts = new Map<string, string>(
        signature.split(",").map((part): [string, string] => {
          const [key, ...rest] = part.split("=");
          return [key?.trim() ?? "", rest.join("=").trim()];
        }),
      );
      const ts = parts.get("ts") ?? "";
      const v1 = parts.get("v1") ?? "";
      if (!ts || !v1) throw Error("Assinatura da notificação ausente.");
      const requestId = headers.get("x-request-id") ?? "";
      const manifest =
        `id:${resourceId};` + (requestId ? `request-id:${requestId};` : "") + `ts:${ts};`;
      const expected = await hmacSha256Hex(this.webhookSecret, manifest);
      if (!timingSafeEqual(expected.toLowerCase(), v1.toLowerCase()))
        throw Error("Assinatura da notificação inválida.");
    }
    // Sem segredo configurado (modo "api-lookup", o caso desta aplicação de
    // Assinaturas, cujo painel não gera segredo de webhook): o aviso é só
    // um gatilho não confiável. A verdade vem da busca do recurso na API do
    // Mercado Pago (normalize*), nunca do corpo do aviso — um id forjado só
    // provoca uma busca que falha (404) e nada muda; um id real de outra
    // assinatura resolve para a assinatura certa, e o livro-caixa confere
    // assinatura/valor/moeda antes de liberar qualquer acesso.
    const notificationId =
      typeof body["id"] === "number" || typeof body["id"] === "string"
        ? String(body["id"])
        : `${body["type"]}:${resourceId}`;
    const eventId = `mercadopago:${notificationId}`;
    switch (body["type"]) {
      case "subscription_preapproval":
        return this.normalizePreapproval(eventId, resourceId);
      case "subscription_authorized_payment":
        return this.normalizeAuthorizedPayment(eventId, resourceId);
      case "payment":
        return this.normalizePayment(eventId, resourceId);
      case "topic_claims_integration_wh":
        return this.normalizeChargeback(eventId, resourceId);
      default:
        throw Error(`Tipo de notificação não suportado: ${body["type"]}.`);
    }
  }

  private async normalizePreapproval(eventId: string, preapprovalId: string) {
    const data = await this.mp(`/preapproval/${encodeURIComponent(preapprovalId)}`, {
      method: "GET",
    });
    const externalId =
      typeof data["id"] === "string" ? data["id"] : String(data["id"] ?? preapprovalId);
    const occurredAt =
      typeof data["last_modified"] === "string" ? data["last_modified"] : new Date().toISOString();
    const status = normalizePreapprovalStatus(data["status"]);
    if (status === "unknown") throw Error("Status de assinatura desconhecido.");
    if (status === "canceled") {
      return {
        eventId,
        externalSubscriptionId: externalId,
        occurredAt,
        kind: "subscription.cancelled",
      } as const;
    }
    if (status === "paused") {
      return {
        eventId,
        externalSubscriptionId: externalId,
        occurredAt,
        kind: "subscription.paused",
      } as const;
    }
    // "authorized" ou "pending": a autorização em si não libera acesso. A liberação
    // acontece quando o pagamento da mensalidade é confirmado (authorized_payment).
    return {
      eventId,
      externalSubscriptionId: externalId,
      occurredAt,
      kind: "subscription.authorized",
    } as const;
  }

  private async normalizeAuthorizedPayment(eventId: string, invoiceId: string) {
    const invoice = await this.mp(`/authorized_payments/${encodeURIComponent(invoiceId)}`, {
      method: "GET",
    });
    const preapprovalId =
      typeof invoice["preapproval_id"] === "string" ? invoice["preapproval_id"] : "";
    if (!preapprovalId) throw Error("Pagamento autorizado sem assinatura.");
    const payment = isRecord(invoice["payment"]) ? invoice["payment"] : null;
    const paymentStatus = payment?.["status"];
    const occurredAt =
      typeof invoice["date_created"] === "string"
        ? invoice["date_created"]
        : new Date().toISOString();
    const amountCents = toCents(invoice["transaction_amount"]);
    const externalPaymentId =
      payment && (typeof payment["id"] === "string" || typeof payment["id"] === "number")
        ? String(payment["id"])
        : undefined;
    if (paymentStatus === "approved") {
      if (amountCents === null || invoice["currency_id"] !== "BRL" || !externalPaymentId)
        throw Error("Pagamento autorizado incompleto.");
      return {
        eventId,
        externalSubscriptionId: preapprovalId,
        externalPaymentId,
        occurredAt,
        kind: "payment.confirmed",
        amountCents,
        currency: "BRL",
        periodStart: occurredAt,
        periodEnd: addMonthsIso(occurredAt, 1),
      } as const;
    }
    if (paymentStatus === "rejected") {
      return {
        eventId,
        externalSubscriptionId: preapprovalId,
        externalPaymentId,
        occurredAt,
        kind: "payment.failed",
        ...(amountCents !== null && invoice["currency_id"] === "BRL"
          ? { amountCents, currency: "BRL" as const }
          : {}),
      } as const;
    }
    // Sem resultado final (ex.: pendente): devolve erro para o Mercado Pago tentar
    // de novo quando o resultado existir, em vez de registrar um resultado errado.
    throw Error("Pagamento autorizado ainda sem resultado final.");
  }

  private async normalizePayment(eventId: string, paymentId: string) {
    const payment = await this.mp(`/v1/payments/${encodeURIComponent(paymentId)}`, {
      method: "GET",
    });
    const status = payment["status"];
    const occurredAt =
      typeof payment["date_approved"] === "string"
        ? payment["date_approved"]
        : typeof payment["date_created"] === "string"
          ? payment["date_created"]
          : new Date().toISOString();
    const amountCents = toCents(payment["transaction_amount"]);
    const externalReference =
      typeof payment["external_reference"] === "string" ? payment["external_reference"] : "";
    const externalPaymentId =
      typeof payment["id"] === "string" || typeof payment["id"] === "number"
        ? String(payment["id"])
        : paymentId;
    if (status === "approved") {
      if (amountCents === null || payment["currency_id"] !== "BRL")
        throw Error("Pagamento incompleto.");
      return {
        eventId,
        externalSubscriptionId: externalReference,
        externalPaymentId,
        occurredAt,
        kind: "payment.confirmed",
        amountCents,
        currency: "BRL",
        periodStart: occurredAt,
        periodEnd: addMonthsIso(occurredAt, 1),
      } as const;
    }
    if (status === "refunded") {
      const refunds = await this.mp(`/v1/payments/${encodeURIComponent(paymentId)}/refunds`, {
        method: "GET",
      });
      const list = Array.isArray(refunds)
        ? refunds
        : Array.isArray(refunds["results"])
          ? (refunds["results"] as unknown[])
          : [];
      const latest = list.find((item) => isRecord(item) && item["id"] !== undefined);
      if (!latest || !isRecord(latest)) throw Error("Reembolso não localizado.");
      const refundAmount = toCents(latest["amount"]);
      const refundId =
        typeof latest["id"] === "string" || typeof latest["id"] === "number"
          ? String(latest["id"])
          : "";
      if (refundAmount === null || !refundId) throw Error("Reembolso incompleto.");
      return {
        eventId,
        externalSubscriptionId: externalReference,
        externalPaymentId,
        occurredAt,
        kind: "refund.confirmed",
        amountCents: refundAmount,
        currency: "BRL",
        externalRefundId: refundId,
      } as const;
    }
    if (status === "cancelled" || status === "rejected") {
      return {
        eventId,
        externalSubscriptionId: externalReference,
        externalPaymentId,
        occurredAt,
        kind: "payment.failed",
      } as const;
    }
    throw Error("Pagamento ainda sem resultado final.");
  }

  private async normalizeChargeback(eventId: string, caseId: string) {
    const chargeback = await this.mp(`/v1/chargebacks/${encodeURIComponent(caseId)}`, {
      method: "GET",
    });
    const paymentId = chargeback["payment_id"];
    if (typeof paymentId !== "string" && typeof paymentId !== "number")
      throw Error("Estorno sem pagamento.");
    const payment = await this.mp(`/v1/payments/${encodeURIComponent(String(paymentId))}`, {
      method: "GET",
    });
    const amountCents = toCents(payment["transaction_amount"]);
    const externalReference =
      typeof payment["external_reference"] === "string" ? payment["external_reference"] : "";
    const occurredAt =
      typeof payment["date_created"] === "string"
        ? payment["date_created"]
        : new Date().toISOString();
    if (amountCents === null || payment["currency_id"] !== "BRL")
      throw Error("Estorno incompleto.");
    return {
      eventId,
      externalSubscriptionId: externalReference,
      externalPaymentId: String(paymentId),
      occurredAt,
      kind: "chargeback.confirmed",
      amountCents,
      currency: "BRL",
    } as const;
  }
}

// Sem Access Token não há provedor: nenhuma cobrança é iniciada e nenhum aviso é
// aceito. O segredo do webhook é opcional: com ele, a assinatura HMAC do aviso é
// obrigatória; sem ele (caso desta aplicação de Assinaturas, cujo painel não
// gera segredo), o aviso vale só como gatilho e a verdade vem da busca do
// recurso na API (modo "api-lookup").
export function configuredPaymentProvider(): PaymentProvider | null {
  const accessToken = process.env["MERCADO_PAGO_ACCESS_TOKEN"];
  if (!accessToken) return null;
  return new MercadoPagoProvider({
    accessToken,
    webhookSecret: process.env["MERCADO_PAGO_WEBHOOK_SECRET"] ?? null,
    notificationUrl: process.env["MERCADO_PAGO_NOTIFICATION_URL"],
    backUrl: process.env["MERCADO_PAGO_BACK_URL"],
  });
}
