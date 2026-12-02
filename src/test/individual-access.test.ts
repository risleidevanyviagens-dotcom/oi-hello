import { describe, expect, it } from "vitest";
import { availableCredits, individualCommand, toolNames } from "../lib/individual-access";

describe("individual access", () => {
  const grant = {
    id: "test",
    kind: "text" as const,
    quantity: 5,
    expires_at: null,
    revoked_at: null,
  };
  it("subtracts recorded consumption without negative balances", () => {
    expect(availableCredits(grant, 2, 0)).toBe(3);
    expect(availableCredits(grant, 8, 0)).toBe(0);
  });
  it("excludes expired and revoked grants", () => {
    expect(availableCredits({ ...grant, expires_at: "2020-01-01" }, 0, Date.now())).toBe(0);
    expect(availableCredits({ ...grant, revoked_at: "2020-01-01" }, 0, Date.now())).toBe(0);
  });
  it("rejects invalid quantities and unknown tools", () => {
    expect(individualCommand.safeParse({ action: "grant", quantity: -1 }).success).toBe(false);
    expect(toolNames).toHaveLength(7);
    expect(individualCommand.safeParse({ action: "permission", operation: "unknown" }).success).toBe(
      false,
    );
  });
});
