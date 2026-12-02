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

describe("Server role verification", () => {
  it("accepts a verified administrator", async () => {
    const db = { rpc: async () => ({ data: true, error: null }) };
    expect(await requireAdmin(db, "admin-id")).toEqual({ userId: "admin-id", role: "admin" });
  });
  it("rejects ordinary users and database errors", async () => {
    await expect(
      requireAdmin({ rpc: async () => ({ data: false, error: null }) }, "user-id"),
    ).rejects.toThrow("não autorizado");
    await expect(
      requireAdmin({ rpc: async () => ({ data: true, error: Error() }) }, "user-id"),
    ).rejects.toThrow("não autorizado");
  });
});
