import { describe, it, expect } from "vitest";
import { accessAllowed, effectiveStatus, planSchema } from "../lib/subscriptions";
import type { Subscription } from "../lib/subscriptions";
const s: Subscription = {
  userId: "test",
  planId: null,
  status: "active",
  source: "manual",
  startsAt: "2027-01-01T00:00:00Z",
  endsAt: "2027-02-01T00:00:00Z",
};
describe("Subscription access", () => {
  it("allows only within the valid period", () => {
    expect(accessAllowed(s, Date.parse(s.startsAt))).toBe(true);
    expect(accessAllowed(s, Date.parse(s.endsAt))).toBe(false);
    expect(effectiveStatus(s, Date.parse(s.endsAt))).toBe("expired");
  });
  it("denies missing, suspended and invalid subscriptions", () => {
    const now = Date.parse(s.startsAt);
    expect(accessAllowed(null, now)).toBe(false);
    expect(accessAllowed({ ...s, status: "suspended" }, now)).toBe(false);
    expect(accessAllowed({ ...s, endsAt: "invalid" }, now)).toBe(false);
  });
  it("requires explicit plan settings", () => {
    expect(planSchema.safeParse({ name: "Test" }).success).toBe(false);
  });
});
