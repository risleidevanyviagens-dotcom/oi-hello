import { describe, it, expect } from "vitest";
import { prepareMigration } from "../lib/local-migration";
const storage = (data: Record<string, string>) => ({ getItem: (key: string) => data[key] ?? null });
describe("Legacy migration preparation", () => {
  it("preserves original payload and stable identity", () => {
    const data = {
      "criarte-vendas-v1-products": JSON.stringify([
        { id: "p1", name: "Teste", pricing: { materials: "10" } },
      ]),
    };
    const before = JSON.stringify(data);
    expect(prepareMigration(storage(data))).toEqual(prepareMigration(storage(data)));
    expect(prepareMigration(storage(data))[0].legacyId).toBe("p1");
    expect(JSON.stringify(data)).toBe(before);
  });
  it("handles profile and campaign identities", () => {
    expect(
      prepareMigration(
        storage({
          "criarte-vendas-v1-profile": '{"name":"Teste"}',
          "criarte-vendas-v1-campaigns": '[{ "occasion":{"id":"x","date":"2027-01-01"}}]',
        }),
      ),
    ).toHaveLength(2);
  });
  it("rejects duplicates and invalid data", () => {
    expect(() =>
      prepareMigration(storage({ "criarte-vendas-v1-products": '[{ "id":"x"},{"id":"x"}]' })),
    ).toThrow();
    expect(() => prepareMigration(storage({ "criarte-vendas-v1-clients": "invalid" }))).toThrow();
  });
  it("returns no invented records", () => expect(prepareMigration(storage({}))).toEqual([]));
});
