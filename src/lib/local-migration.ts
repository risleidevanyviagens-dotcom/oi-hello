// Local migration preparation only. Never upload without verified identity and explicit consent.
export const collections = [
  "products",
  "clients",
  "offers",
  "messages",
  "sales-plans",
  "campaigns",
  "gallery",
  "profile",
] as const;
export type Collection = (typeof collections)[number];
export type MigrationRecord = {
  collection: Collection;
  legacyId: string;
  payload: Record<string, unknown>;
};
export function prepareMigration(storage: Pick<Storage, "getItem">): MigrationRecord[] {
  const records: MigrationRecord[] = [];
  for (const collection of collections) {
    const raw = storage.getItem("criarte-vendas-v1-" + collection);
    if (raw === null) continue;
    const parsed: unknown = JSON.parse(raw);
    const entries = collection === "profile" ? [parsed] : parsed;
    if (!Array.isArray(entries)) throw Error("Formato inválido: " + collection);
    const ids = new Set<string>();
    for (const entry of entries) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        throw Error("Registro inválido: " + collection);
      const payload = entry as Record<string, unknown>;
      const legacyId =
        collection === "profile"
          ? "profile"
          : typeof payload.id === "string" && payload.id
            ? payload.id
            : collection === "campaigns" &&
                payload.occasion &&
                typeof payload.occasion === "object" &&
                "id" in payload.occasion &&
                "date" in payload.occasion
              ? JSON.stringify([payload.occasion.id, payload.occasion.date])
              : "";
      if (!legacyId || ids.has(legacyId))
        throw Error("Identificador ausente ou duplicado: " + collection);
      ids.add(legacyId);
      records.push({ collection, legacyId, payload });
    }
  }
  return records;
}
// The future authenticated server adapter must derive owner from its verified session,
// enforce RLS and use (owner_id, collection, legacy_id) for idempotent import.
export interface MigrationGateway {
  importIfAbsent(
    records: readonly MigrationRecord[],
  ): Promise<{ imported: number; existing: number }>;
}
