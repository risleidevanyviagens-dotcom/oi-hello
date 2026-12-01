import { describe, it, expect, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { collectionOf } from "../lib/cloud-sync";
describe("Sincronização com a conta", () => {
  it("sincroniza somente as coleções conhecidas do app", () => {
    expect(collectionOf("criarte-vendas-v1-products")).toBe("products");
    expect(collectionOf("criarte-vendas-v1-profile")).toBe("profile");
    expect(collectionOf("criarte-vendas-owner")).toBeNull();
    expect(collectionOf("criarte-vendas-v1-desconhecida")).toBeNull();
  });
});
