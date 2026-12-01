import { describe, it, expect } from "vitest";
import { normalizeClient, opportunities, addPurchase } from "../lib/client-opportunities";
describe("Clientes", () => {
  it("preserva cadastro antigo", () =>
    expect(
      normalizeClient({ name: "Ana", status: "Cliente frequente", phone: "17999999999" }),
    ).toEqual({ name: "Ana", status: "Cliente recorrente", phone: "17999999999" }));
  it("identifica oportunidades", () =>
    expect(
      opportunities(
        {
          status: "Cliente recorrente",
          lastPurchase: "2026-08-01",
          birthday: "1990-12-10",
          interest: "Agenda",
        },
        "2026-12-01",
      ),
    ).toEqual([
      "Sem comprar há 90 dias ou mais",
      "Interesse em produto",
      "Aniversariante do mês",
      "Possível recompra",
    ]));
  it("respeita recusa de contato", () =>
    expect(
      opportunities({ status: "Não deseja contato", interest: "Agenda" }, "2026-12-01"),
    ).toEqual([]));
  it("registra compra sem perder dados", () => {
    const c = addPurchase(
      { name: "Ana", total: "50", lastPurchase: "2026-11-30", purchased: "Agenda" },
      "2026-11-01",
      "Bloco",
      20,
      "Entregue",
    );
    expect(c.total).toBe("70");
    expect(c.lastPurchase).toBe("2026-11-30");
    expect(c.purchased).toBe("Agenda; Bloco");
    expect(JSON.parse(c.history)).toHaveLength(1);
  });
  it("rejeita compra inválida", () =>
    expect(() => addPurchase({}, "2026-12-01", "", 0, "")).toThrow());
});
