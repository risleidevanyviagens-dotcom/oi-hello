import { describe, it, expect } from "vitest";
import { contentTypes, tones, initialBrief, localCopy } from "../lib/messages";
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
