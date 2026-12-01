import { describe, it, expect } from "vitest";
import { targetUnits, progress, localPlan, needs } from "../lib/sales-plan";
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
