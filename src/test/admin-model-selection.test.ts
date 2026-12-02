import { describe, expect, it } from "vitest";
import { IMAGE_MODEL, TEXT_MODEL, validateModelSelection } from "../lib/ai-models";

describe("administrative model selection", () => {
  it.each([
    ["text", TEXT_MODEL],
    ["imageCreate", IMAGE_MODEL],
    ["imageEdit", IMAGE_MODEL],
  ])("accepts the allowed model for %s without enabling generation", (kind, model) => {
    expect(validateModelSelection({ action: "model", kind, model })).toEqual({
      action: "model",
      kind,
      model,
      enabled: false,
    });
  });

  it("rejects incompatible and unknown models", () => {
    expect(() =>
      validateModelSelection({ action: "model", kind: "text", model: IMAGE_MODEL }),
    ).toThrow();
    expect(() =>
      validateModelSelection({ action: "model", kind: "imageEdit", model: "unknown" }),
    ).toThrow();
  });

  it("rejects attempts to enable generation or change the budget", () => {
    expect(() =>
      validateModelSelection({ action: "model", kind: "text", model: TEXT_MODEL, enabled: true }),
    ).toThrow();
    expect(() =>
      validateModelSelection({ action: "model", kind: "text", model: TEXT_MODEL, budget: 1 }),
    ).toThrow();
  });
});
