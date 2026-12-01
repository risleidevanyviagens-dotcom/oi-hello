import { describe, it, expect } from "vitest";
import { getVerifiedSession, hasAdminPermission, requireAdmin } from "../lib/admin-auth.server";
describe("Administrative permissions", () => {
  it("rejects anonymous and ordinary users", () => {
    expect(hasAdminPermission(null)).toBe(false);
    expect(hasAdminPermission({ userId: "test", role: "user" })).toBe(false);
  });
  it("requires a nonempty verified administrator identity", () => {
    expect(hasAdminPermission({ userId: "", role: "admin" })).toBe(false);
    expect(hasAdminPermission({ userId: "test", role: "admin" })).toBe(true);
  });
  it("fails closed until authentication is integrated", async () => {
    expect(await getVerifiedSession()).toBeNull();
    await expect(requireAdmin()).rejects.toThrow("não autorizado");
  });
});
