import { describe, expect, it } from "vitest";
import { calculate, initialPricing } from "../lib/pricing";
const example = {
  ...initialPricing,
  materials: "15",
  minutes: "90",
  hourly: "20",
  indirect: "2",
  other: "1",
  margin: "30",
  fees: "5",
};
describe("Calculadora básica", () => {
  it("calcula custos, mão de obra, taxas e margem", () => {
    const r = calculate(example)!;
    expect(r.materials).toBe(15);
    expect(r.labor).toBe(30);
    expect(r.additional).toBe(3);
    expect(r.cost).toBe(48);
    expect(r.price).toBe(73.85);
    expect(r.profit).toBeCloseTo(22.1575);
    expect(r.margin).toBeGreaterThanOrEqual(30);
  });
  it("aceita tempos acima de 59 minutos", () => {
    expect(calculate({ ...example, minutes: "60" })?.labor).toBe(20);
    expect(calculate({ ...example, minutes: "120" })?.labor).toBe(40);
  });
  it("aceita despesas e taxas opcionais vazias", () => {
    const r = calculate({ ...initialPricing, materials: "20", margin: "20" })!;
    expect(r.cost).toBe(20);
    expect(r.price).toBe(25);
    expect(r.profit).toBe(5);
  });
  it("rejeita entradas inválidas", () => {
    expect(calculate(initialPricing)).toBeNull();
    expect(calculate({ ...example, minutes: "-1" })).toBeNull();
    expect(calculate({ ...example, hourly: "" })).toBeNull();
    expect(calculate({ ...example, margin: "95" })).toBeNull();
    expect(calculate({ ...example, materials: "-1" })).toBeNull();
    expect(calculate({ ...example, minutes: "1.5" })).toBeNull();
  });
});
