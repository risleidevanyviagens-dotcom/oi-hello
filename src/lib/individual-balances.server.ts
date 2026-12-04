import { availableCredits, individualDatabase } from "./individual-access";
import type { Grant } from "./individual-access";

export async function creditBalances(db: ReturnType<typeof individualDatabase>, grants: Grant[]) {
  const now = Date.now();
  return Promise.all(
    grants.map(async (grant) => {
      const usage = await db
        .from("ai_credit_consumptions")
        .select("id", { count: "exact", head: true })
        .eq("grant_id", grant.id);
      if (usage.error || usage.count === null) throw Error("Saldo indisponível.");
      return { ...grant, available: availableCredits(grant, usage.count, now) };
    }),
  );
}

export async function getOwnCreditBalance(owner: string) {
  const { supabaseAdmin } = await import("../integrations/supabase/client.server");
  const db = individualDatabase(supabaseAdmin);
  const { data, error, count } = await db
    .from("ai_credit_grants")
    .select("id,kind,quantity,expires_at,revoked_at", { count: "exact" })
    .eq("user_id", owner);
  if (error || count !== data?.length) throw Error("Saldo indisponível.");

  const grants = await creditBalances(db, (data ?? []) as Grant[]);
  const balance = { text: 0, image: 0 };
  for (const grant of grants) balance[grant.kind] += grant.available;
  return balance;
}
