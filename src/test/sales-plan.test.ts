import { describe, it, expect } from "vitest";
import { targetUnits, progress, localPlan, needs, generateSalesAI } from "../lib/sales-plan";
import type { SalesBrief } from "../lib/sales-plan";
const b: SalesBrief = {
  need: needs[0],
  goal: "500",
  deadline: "2027-01-01",
  channel: "WhatsApp",
  discount: false,
  gift: false,
  products: [
    {
      id: "a",
      name: "Agenda",
      price: "80",
      cost: "40",
      stock: "3",
      status: "Pronta entrega",
      deadline: "",
      description: "Capa personalizada",
    },
  ],
};
describe("Plano de vendas", () => {
  it("arredonda quantidade para cima", () => expect(targetUnits(500, 80)).toBe(7));
  it("rejeita preço inválido", () => expect(targetUnits(500, 0)).toBeNull());
  it("acompanha faturamento", () =>
    expect(progress(500, [100, 200])).toEqual({ total: 300, remaining: 200, percent: 60 }));
  it("avisa estoque insuficiente", () =>
    expect(localPlan(b).strategy).toContain("não cobre a meta"));
  it("não sugere produto indisponível", () =>
    expect(() =>
      localPlan({ ...b, products: [{ ...b.products[0], status: "Indisponível" }] }),
    ).toThrow());
  it("gera plano para as sete necessidades", () => {
    for (const need of needs) expect(localPlan({ ...b, need }).tasks.length).toBeGreaterThan(0);
  });
});

describe("Mentoria de vendas com IA", () => {
  it("envia meta, canal e produtos disponíveis", async () => {
    const plan = localPlan(b);
    const result = await generateSalesAI(b, async (data) => {
      expect(data.operation).toBe("sales-today");
      expect(data.productIds).toEqual(["a"]);
      expect(JSON.parse(data.brief)).toMatchObject({ goal: "500", channel: "WhatsApp" });
      return { status: "ok", result: { kind: "text", text: JSON.stringify(plan) } };
    });
    expect(result).toEqual(plan);
  });
  it("respeita bloqueio de geração", async () => {
    await expect(
      generateSalesAI(b, async () => ({ status: "unavailable", message: "IA bloqueada" })),
    ).rejects.toThrow("IA bloqueada");
  });
  it("rejeita produto não selecionado na resposta", async () => {
    const plan = { ...localPlan(b), productId: "outro" };
    await expect(
      generateSalesAI(b, async () => ({
        status: "ok",
        result: { kind: "text", text: JSON.stringify(plan) },
      })),
    ).rejects.toThrow("Produto indisponível");
  });
  it("rejeita resposta sem estrutura válida", async () => {
    await expect(
      generateSalesAI(b, async () => ({
        status: "ok",
        result: { kind: "text", text: "{}" },
      })),
    ).rejects.toThrow("estratégia válida");
  });
});
