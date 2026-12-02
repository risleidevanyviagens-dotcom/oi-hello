// Client-safe AI model allowlist and published gateway prices (credits per unit).
// Prices from listModels() on 2026-12-02; refresh when models change.
import { z } from "zod";
import type { ModelKind } from "./ai-contract";
export const TEXT_MODEL = "openai/gpt-6-astra" as const;
export const IMAGE_MODEL = "openai/gpt-image-2.5-sunburst" as const;
export const allowedModels: Record<ModelKind, readonly string[]> = {
  text: [TEXT_MODEL],
  imageEdit: [IMAGE_MODEL],
  imageCreate: [IMAGE_MODEL],
};
export const prices = {
  [TEXT_MODEL]: { inputToken: 0.00004, outputToken: 0.0002 },
  [IMAGE_MODEL]: { inputToken: 0.00002, outputToken: 0.00012 },
} as const;
export function isAllowedModel(kind: ModelKind, model: string) {
  return allowedModels[kind].includes(model);
}
export const modelSelectionSchema = z
  .object({
    action: z.literal("model"),
    kind: z.enum(["text", "imageCreate", "imageEdit"]),
    model: z.string(),
  })
  .strict();
export function validateModelSelection(input: unknown) {
  const selection = modelSelectionSchema.parse(input);
  if (!isAllowedModel(selection.kind, selection.model)) throw Error("Modelo não permitido.");
  return { ...selection, enabled: false as const };
}
type Usage = { input_tokens?: unknown; output_tokens?: unknown } | null | undefined;
const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
export function costCredits(model: keyof typeof prices, usage: Usage) {
  const p = prices[model];
  return n(usage?.input_tokens) * p.inputToken + n(usage?.output_tokens) * p.outputToken;
}
/** Closest supported GPT Image size keeping orientation. */
export function imageSize(width: number, height: number) {
  const r = width / height;
  return r > 1.2 ? "1536x1024" : r < 0.83 ? "1024x1536" : "1024x1024";
}
