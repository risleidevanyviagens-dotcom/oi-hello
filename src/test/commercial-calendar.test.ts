import { describe, it, expect } from "vitest";
import {
  occasions,
  easter,
  shift,
  daysUntil,
  newCampaign,
  validCampaign,
  generateCalendarAI,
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

describe("Personalização de campanhas com IA", () => {
  const campaign = { ...newCampaign(occasions(2027)[0]), productIds: ["a"], goal: "500" };
  const catalog: Record<string, string>[] = [
    { id: "a", name: "Agenda", price: "80", photo: "imagem privada" },
    { id: "b", name: "Bloco" },
  ];
  const advice = { products: "Agenda", offer: "Kit", strategy: "Prepare a divulgação." };
  it("envia ocasião, meta, prazos e somente produtos selecionados", async () => {
    const result = await generateCalendarAI(
      campaign,
      catalog,
      "Papelaria",
      "2026-12-01",
      async (data) => {
        expect(data.operation).toBe("calendar");
        expect(data.productIds).toEqual(["a"]);
        expect(JSON.parse(data.brief)).toMatchObject({
          goal: "500",
          segment: "Papelaria",
          production: campaign.production,
          promotion: campaign.promotion,
          occasion: { date: campaign.occasion.date },
        });
        expect(data.brief).not.toContain("imagem privada");
        return { status: "ok", result: { kind: "text", text: JSON.stringify(advice) } };
      },
    );
    expect(result).toEqual(advice);
  });
  it("respeita o bloqueio de geração", async () => {
    await expect(
      generateCalendarAI(campaign, catalog, "", "2026-12-01", async () => ({
        status: "unavailable",
        message: "IA bloqueada",
      })),
    ).rejects.toThrow("IA bloqueada");
  });
  it("rejeita resposta incompleta", async () => {
    await expect(
      generateCalendarAI(campaign, catalog, "", "2026-12-01", async () => ({
        status: "ok",
        result: { kind: "text", text: "{}" },
      })),
    ).rejects.toThrow("campanha válida");
  });
  it("não envia campanha com prazo inválido", async () => {
    await expect(
      generateCalendarAI({ ...campaign, goal: "-1" }, catalog, "", "2026-12-01", async () => {
        throw Error("Não deveria chamar o serviço");
      }),
    ).rejects.toThrow("Confira a meta");
  });
});
