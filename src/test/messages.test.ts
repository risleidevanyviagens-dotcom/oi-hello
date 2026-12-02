import { describe, it, expect } from "vitest";
import {
  contentTypes,
  tones,
  initialBrief,
  localCopy,
  createAICopyProvider,
} from "../lib/messages";
describe("Modelos de mensagens", () => {
  const brief = {
    ...initialBrief,
    product: "Agenda",
    benefits: "Capa personalizada",
    terms: "R$ 80,00",
  };
  it("gera todos os tipos e tons", () => {
    for (const type of contentTypes)
      for (const tone of tones) {
        const text = localCopy({
          brief: { ...brief, type, tone },
          action: "generate",
          previous: "",
          variant: 0,
        });
        expect(text).toContain("R$ 80,00");
        expect(text).toContain("Capa personalizada");
      }
  });
  it("gera outra versão natural", () => {
    const request = { brief, action: "another" as const, previous: "", variant: 0 };
    expect(localCopy(request)).not.toBe(localCopy({ ...request, variant: 1 }));
  });
  it("preserva preço ao encurtar", () => {
    expect(
      localCopy({
        brief,
        action: "shorten",
        previous: "Oi! Tudo bem?\n\nAgenda\n\nR$ 80,00",
        variant: 0,
      }),
    ).toContain("R$ 80,00");
  });
  it("organiza stories", () => {
    expect(
      localCopy({
        brief: { ...brief, type: contentTypes[5] },
        action: "generate",
        previous: "",
        variant: 0,
      }),
    ).toContain("Story 3");
  });
});

describe("Integração de mensagens com IA", () => {
  const request = {
    brief: { ...initialBrief, product: "Agenda", productId: "p1", terms: "R$ 80,00" },
    action: "shorten" as const,
    previous: "Texto anterior",
    variant: 1,
  };
  it("envia produto, condições e revisão ao serviço autenticado", async () => {
    const provider = createAICopyProvider(async (data) => {
      expect(data.operation).toBe("messages");
      expect(data.productIds).toEqual(["p1"]);
      expect(JSON.parse(data.brief)).toMatchObject({
        terms: "R$ 80,00",
        action: "shorten",
        previous: "Texto anterior",
      });
      return { status: "ok", result: { kind: "text", text: "Agenda por R$ 80,00" } };
    });
    expect(await provider(request)).toBe("Agenda por R$ 80,00");
  });
  it("propaga bloqueio e limite sem gerar texto alternativo", async () => {
    for (const status of ["denied", "unavailable"] as const) {
      const provider = createAICopyProvider(async () => ({ status, message: "IA bloqueada" }));
      await expect(provider(request)).rejects.toThrow("IA bloqueada");
    }
  });
  it("rejeita resposta vazia ou de imagem", async () => {
    const provider = createAICopyProvider(async () => ({
      status: "ok",
      result: { kind: "image", assetId: "asset" },
    }));
    await expect(provider(request)).rejects.toThrow("mensagem válida");
  });
});
