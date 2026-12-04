import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "../integrations/supabase/auth-middleware";
import { aiPeriod } from "./ai-period";

export const getAccountConsumption = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = context.supabase;
    const owner = context.userId;
    const period = aiPeriod();
    const { getOwnCreditBalance } = await import("./individual-balances.server");
    const [assignment, texts, images, credits] = await Promise.all([
      db.from("user_ai_plans").select("*,ai_plans(*)").eq("user_id", owner).maybeSingle(),
      db
        .from("ai_operations")
        .select("id", { count: "exact", head: true })
        .eq("user_id", owner)
        .eq("period", period)
        .eq("kind", "text")
        .eq("status", "completed"),
      db
        .from("ai_operations")
        .select("id", { count: "exact", head: true })
        .eq("user_id", owner)
        .eq("period", period)
        .in("kind", ["imageCreate", "imageEdit"])
        .eq("status", "completed"),
      getOwnCreditBalance(owner).catch(() => null),
    ]);
    if (
      assignment.error ||
      texts.error ||
      images.error ||
      texts.count === null ||
      images.count === null
    )
      throw Error("Não foi possível consultar o consumo da conta.");
    return {
      period: period.slice(0, 7),
      plan: assignment.data?.ai_plans?.name ?? null,
      status: assignment.data?.status ?? null,
      endsAt: assignment.data?.ends_at ?? null,
      textLimit: assignment.data?.ai_plans?.text_limit ?? null,
      imageLimit: assignment.data?.ai_plans?.image_limit ?? null,
      credits,
      texts: texts.count,
      images: images.count,
    };
  });
