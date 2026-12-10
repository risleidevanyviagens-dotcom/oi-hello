import { describe, it, expect } from "vitest";
import { createWebhookRateLimiter, clientIpFromHeaders } from "../lib/webhook-rate-limit.server";

describe("createWebhookRateLimiter", () => {
  it("permite até o limite dentro da janela", () => {
    const limiter = createWebhookRateLimiter(3, 60_000);
    expect(limiter.check("1.2.3.4", 1_000)).toBe(true);
    expect(limiter.check("1.2.3.4", 2_000)).toBe(true);
    expect(limiter.check("1.2.3.4", 3_000)).toBe(true);
  });

  it("bloqueia o pedido seguinte quando o limite é atingido", () => {
    const limiter = createWebhookRateLimiter(3, 60_000);
    expect(limiter.check("1.2.3.4", 1_000)).toBe(true);
    expect(limiter.check("1.2.3.4", 2_000)).toBe(true);
    expect(limiter.check("1.2.3.4", 3_000)).toBe(true);
    expect(limiter.check("1.2.3.4", 4_000)).toBe(false);
    expect(limiter.check("1.2.3.4", 5_000)).toBe(false);
  });

  it("libera de novo depois que a janela passa", () => {
    const limiter = createWebhookRateLimiter(2, 60_000);
    expect(limiter.check("1.2.3.4", 1_000)).toBe(true);
    expect(limiter.check("1.2.3.4", 2_000)).toBe(true);
    expect(limiter.check("1.2.3.4", 3_000)).toBe(false);
    // A janela de 60s passou para os dois primeiros pedidos.
    expect(limiter.check("1.2.3.4", 61_000)).toBe(true);
    expect(limiter.check("1.2.3.4", 62_000)).toBe(true);
    expect(limiter.check("1.2.3.4", 63_000)).toBe(false);
  });

  it("isola IPs diferentes", () => {
    const limiter = createWebhookRateLimiter(1, 60_000);
    expect(limiter.check("1.2.3.4", 1_000)).toBe(true);
    expect(limiter.check("1.2.3.4", 2_000)).toBe(false);
    expect(limiter.check("5.6.7.8", 2_000)).toBe(true);
    expect(limiter.check("5.6.7.8", 3_000)).toBe(false);
  });
});

describe("clientIpFromHeaders", () => {
  it("prefere cf-connecting-ip", () => {
    const headers = new Headers();
    headers.set("cf-connecting-ip", "1.2.3.4");
    headers.set("x-forwarded-for", "5.6.7.8, 9.9.9.9");
    expect(clientIpFromHeaders(headers)).toBe("1.2.3.4");
  });

  it("usa a primeira entrada de x-forwarded-for quando não há cf-connecting-ip", () => {
    const headers = new Headers();
    headers.set("x-forwarded-for", "5.6.7.8, 9.9.9.9");
    expect(clientIpFromHeaders(headers)).toBe("5.6.7.8");
  });

  it("devolve unknown sem nenhum dos cabeçalhos", () => {
    expect(clientIpFromHeaders(new Headers())).toBe("unknown");
  });
});
