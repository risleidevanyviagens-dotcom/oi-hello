import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "../integrations/supabase/auth-middleware";
import { hasCommercialAccess } from "./commercial-contract";
import type { SubscriptionStatus } from "./commercial-contract";

export const getAccountSubscription = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("commercial_subscriptions")
      .select("status,period_end,cancel_at_period_end,commercial_plans(name)")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw Error("Não foi possível consultar a assinatura.");
    if (!data) return null;

    return {
      status: data.status,
      plan: data.commercial_plans?.name ?? null,
      periodEnd: data.period_end,
      cancelAtPeriodEnd: data.cancel_at_period_end,
      hasAccess: hasCommercialAccess(
        data.status as SubscriptionStatus,
        data.period_end ?? "",
        Date.now(),
      ),
    };
  });
