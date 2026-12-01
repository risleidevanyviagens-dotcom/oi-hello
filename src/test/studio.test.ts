import { describe, it, expect } from "vitest";
import { contain, formats, edits, needsProvider, renderStudio } from "../lib/studio";
describe("Estúdio", () => {
  it("preserva proporções e enquadramento", () => {
    for (const f of formats) {
      const r = contain(800, 600, f.width, f.height);
      expect(r.width / r.height).toBeCloseTo(4 / 3);
      expect(r.width).toBeLessThanOrEqual(f.width);
      expect(r.height).toBeLessThanOrEqual(f.height);
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
    }
  });
  it("rejeita dimensões inválidas", () => expect(() => contain(0, 600, 1080, 1080)).toThrow());
  it("distingue edições locais e externas", () =>
    expect(edits.map(needsProvider)).toEqual([true, true, false, false, true, true, false]));
  it("não simula remoção de fundo", async () => {
    await expect(
      renderStudio(
        {
          original: "",
          edit: edits[0],
          style: "",
          description: "",
          width: 1080,
          height: 1080,
          variant: 0,
        },
        { name: "", headline: "", price: "", terms: "", logo: "" },
      ),
    ).rejects.toThrow("serviço de IA");
  });
});
