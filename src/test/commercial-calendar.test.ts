import { describe, it, expect } from "vitest";
import {
  occasions,
  easter,
  shift,
  daysUntil,
  newCampaign,
  validCampaign,
} from "../lib/commercial-calendar";
describe("Calendário comercial", () => {
  it("calcula Páscoa", () => {
    expect(easter(2026)).toBe("2026-04-05");
    expect(easter(2027)).toBe("2027-03-28");
    expect(easter(2028)).toBe("2028-04-16");
  });
  it("calcula datas móveis de 2027", () => {
    const d = occasions(2027);
    expect(d.find((x) => x.id === "maes")?.date).toBe("2027-05-09");
    expect(d.find((x) => x.id === "pais")?.date).toBe("2027-08-08");
    expect(d.find((x) => x.id === "black")?.date).toBe("2027-11-26");
    expect(d.find((x) => x.id === "carnaval")?.date).toBe("2027-02-09");
  });
  it("atravessa anos e meses", () => {
    expect(shift("2027-01-01", -60)).toBe("2026-11-02");
    expect(daysUntil("2027-01-01", "2026-12-01")).toBe(31);
  });
  it("valida planejamento", () => {
    const c = newCampaign(occasions(2027)[0]);
    expect(validCampaign(c)).toBe(true);
    expect(validCampaign({ ...c, goal: "-1" })).toBe(false);
    expect(validCampaign({ ...c, production: "2027-01-02" })).toBe(false);
  });
});
