import { describe, it, expect } from "vitest";
import {
  contain,
  formats,
  edits,
  needsProvider,
  renderStudio,
  applyProductMask,
  segmentUniformBackground,
} from "../lib/studio";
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

describe("Preservação do produto", () => {
  it("preserva os canais originais dos pixels protegidos", () => {
    const original = new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 255]);
    const mask = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]);
    expect([...applyProductMask(original, mask)]).toEqual([10, 20, 30, 255, 40, 50, 60, 0]);
    expect(original[7]).toBe(255);
  });
  it("rejeita máscara de tamanho incompatível", () => {
    expect(() => applyProductMask(new Uint8ClampedArray(8), new Uint8ClampedArray(4))).toThrow();
  });
  it("rejeita máscara ambígua", () => {
    const mask = new Uint8ClampedArray([128, 128, 128, 255]);
    expect(() => applyProductMask(new Uint8ClampedArray(4), mask)).toThrow("preto e branco");
  });
  it("rejeita máscara que remove todo o produto", () => {
    const mask = new Uint8ClampedArray([0, 0, 0, 255]);
    expect(() => applyProductMask(new Uint8ClampedArray(4), mask)).toThrow("sem separação");
  });
});

describe("Segmentação automática local", () => {
  it("remove fundo uniforme sem alterar o produto central", () => {
    const pixels = new Uint8ClampedArray(36).fill(255);
    pixels.set([10, 20, 30, 255], 16);
    const mask = segmentUniformBackground(pixels, 3, 3);
    const result = applyProductMask(pixels, mask);
    expect([...result.slice(16, 20)]).toEqual([10, 20, 30, 255]);
    expect(result[3]).toBe(0);
  });
  it("rejeita fundo sem separação", () => {
    expect(() => segmentUniformBackground(new Uint8ClampedArray(36).fill(255), 3, 3)).toThrow();
  });
  it("rejeita cantos de cores diferentes", () => {
    const pixels = new Uint8ClampedArray(36).fill(255);
    pixels[0] = 0;
    expect(() => segmentUniformBackground(pixels, 3, 3)).toThrow("Fundo complexo");
  });
});
