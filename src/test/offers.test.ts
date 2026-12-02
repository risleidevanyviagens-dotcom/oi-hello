import { describe, it, expect } from "vitest";
import {
  calculateOffer,
  initialOffer,
  offerTypes,
  emptyItem,
  generateOfferAI,
} from "../lib/offers";
const d = {
  ...initialOffer,
  main: { ...emptyItem, name: "Agenda", price: "100", cost: "40", qty: "3" },
  extra: { ...emptyItem, name: "Bloco", price: "30", cost: "10", qty: "2" },
  amount: "20",
  payQty: "2",
  fees: "5",
};
describe("Ofertas", () => {
  it("desconto percentual e em reais", () => {
    for (const type of [offerTypes[0], offerTypes[1]])
      expect(calculateOffer({ ...d, type })).toMatchObject({
        original: 100,
        promo: 80,
        savings: 20,
        cost: 40,
        profit: 36,
        margin: 45,
      });
  });
  it("preço promocional", () =>
    expect(calculateOffer({ ...d, type: offerTypes[2], amount: "70" })).toMatchObject({
      promo: 70,
      profit: 26.5,
    }));
  it("combo", () =>
    expect(calculateOffer({ ...d, type: offerTypes[3], amount: "120" })).toMatchObject({
      original: 160,
      promo: 120,
      cost: 60,
      profit: 54,
    }));
  it("compre mais", () =>
    expect(calculateOffer({ ...d, type: offerTypes[4] })).toMatchObject({
      original: 300,
      promo: 200,
      cost: 120,
      profit: 70,
    }));
  it("brinde", () =>
    expect(calculateOffer({ ...d, type: offerTypes[5] })).toMatchObject({
      original: 160,
      promo: 100,
      cost: 60,
      profit: 35,
    }));
  it("custo ausente, prejuízo e empate", () => {
    expect(calculateOffer({ ...d, main: { ...d.main, cost: "" } })?.profit).toBeNull();
    expect(calculateOffer({ ...d, type: offerTypes[2], amount: "30" })?.profit).toBe(-11.5);
    expect(calculateOffer({ ...d, type: offerTypes[2], amount: "40", fees: "0" })?.profit).toBe(0);
  });
  it("rejeita descontos e quantidades inválidos", () => {
    expect(calculateOffer({ ...d, amount: "101" })).toBeNull();
    expect(calculateOffer({ ...d, type: offerTypes[4], payQty: "3" })).toBeNull();
  });
});

describe("Integração de ofertas com IA", () => {
  it("envia valores calculados e somente produtos selecionados", async () => {
    const draft = { ...d, main: { ...d.main, id: "p1" }, extra: { ...d.extra, id: "p2" } };
    const text = await generateOfferAI(draft, async (data) => {
      expect(data.operation).toBe("offers");
      expect(data.productIds).toEqual(["p1"]);
      expect(JSON.parse(data.brief)).toMatchObject({ profit: 36, margin: 45 });
      expect(data.brief).toContain("80,00");
      return { status: "ok", result: { kind: "text", text: "Sugestão" } };
    });
    expect(text).toBe("Sugestão");
  });
  it("respeita bloqueios e limites", async () => {
    await expect(
      generateOfferAI(d, async () => ({ status: "denied", message: "Limite atingido" })),
    ).rejects.toThrow("Limite atingido");
  });
  it("não envia ofertas inválidas", async () => {
    await expect(
      generateOfferAI({ ...d, amount: "101" }, async () => {
        throw Error("Não deveria chamar o serviço");
      }),
    ).rejects.toThrow("Preencha uma oferta válida");
  });
  it("rejeita respostas de imagem", async () => {
    await expect(
      generateOfferAI(d, async () => ({
        status: "ok",
        result: { kind: "image", assetId: "asset" },
      })),
    ).rejects.toThrow("sugestão válida");
  });
});
