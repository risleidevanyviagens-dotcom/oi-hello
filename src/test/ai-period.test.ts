import { describe, expect, it } from "vitest";
import { aiPeriod } from "../lib/ai-period";

describe("AI consumption period", () => {
  it("uses the previous local month before midnight in São Paulo", () => {
    expect(aiPeriod(new Date("2027-01-01T02:59:59Z"))).toBe("2026-12-01");
  });

  it("starts the new period at midnight in São Paulo", () => {
    expect(aiPeriod(new Date("2027-01-01T03:00:00Z"))).toBe("2027-01-01");
  });
});
