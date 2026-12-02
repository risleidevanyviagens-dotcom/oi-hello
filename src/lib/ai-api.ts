import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "../integrations/supabase/auth-middleware";
import { requestSchema } from "./ai-contract";

const blocked = {
  status: "unavailable" as const,
  message: "As gerações com IA estão bloqueadas até a autorização da administração.",
};

export const requestAI = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => requestSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { configuredInfrastructure, buildContext, executeAI } =
      await import("./ai-service.server");
    const { data: settings } = await context.supabase
      .from("ai_settings")
      .select("generation_enabled")
      .maybeSingle();
    if (process.env["AI_GENERATION_AUTHORIZED"] !== "true" || !settings?.generation_enabled)
      return blocked;
    const infra = await configuredInfrastructure(context.userId);
    if (!infra) return executeAI(context.userId, data, "", null);
    const { data: rows, error } = await context.supabase
      .from("user_collections")
      .select("collection,data")
      .eq("user_id", context.userId)
      .in("collection", ["profile", "products"]);
    if (error)
      return {
        status: "unavailable" as const,
        message: "Não foi possível carregar o perfil do negócio.",
      };
    const profile = rows?.find((r) => r.collection === "profile")?.data;
    const products = rows?.find((r) => r.collection === "products")?.data;
    return executeAI(context.userId, data, buildContext(profile, products, data.productIds), infra);
  });

/** Whether AI is switched on, plus this user's own real usage this month. */
export const getAIStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: s } = await context.supabase
      .from("ai_settings")
      .select("generation_enabled")
      .maybeSingle();
    const month = new Date();
    month.setUTCDate(1);
    const { data: ops } = await context.supabase
      .from("ai_operations")
      .select("kind,status")
      .eq("user_id", context.userId)
      .gte("period", month.toISOString().slice(0, 10))
      .neq("status", "refunded");
    const used = ops ?? [];
    return {
      enabled: process.env["AI_GENERATION_AUTHORIZED"] === "true" && !!s?.generation_enabled,
      texts: used.filter((o) => o.kind === "text").length,
      images: used.filter((o) => o.kind !== "text").length,
    };
  });

/** Short-lived link to one of the user's own private AI images (storage RLS enforces ownership). */
export const getAIAsset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ assetId: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.png$/) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    if (!data.assetId.startsWith(context.userId + "/")) return { url: null };
    const { data: signed } = await context.supabase.storage
      .from("ai-assets")
      .createSignedUrl(data.assetId, 300);
    return { url: signed?.signedUrl ?? null };
  });

const adminUpdate = z
  .object({
    generationEnabled: z.boolean().optional(),
    monthlyBudgetCredits: z.number().min(0).max(1_000_000).optional(),
  })
  .strict();

/** Admin-only overview: settings, models, plans and usage/cost this month. */
export const getAIAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin(context.supabase as never, context.userId);
    const [settings, models, plans, ops] = await Promise.all([
      context.supabase.from("ai_settings").select("*").maybeSingle(),
      context.supabase.from("ai_models").select("*"),
      context.supabase.from("ai_plans").select("*"),
      context.supabase
        .from("ai_operations")
        .select("user_id,operation,kind,model,status,estimated_credits,actual_credits,created_at")
        .order("created_at", { ascending: false })
        .limit(500),
    ]);
    return {
      settings: settings.data,
      models: models.data ?? [],
      plans: plans.data ?? [],
      operations: ops.data ?? [],
    };
  });

export const updateAISettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => adminUpdate.parse(input))
  .handler(async ({ data, context }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin(context.supabase as never, context.userId);
    const patch: {
      updated_at: string;
      updated_by: string;
      generation_enabled?: boolean;
      monthly_budget_credits?: number;
    } = {
      updated_at: new Date().toISOString(),
      updated_by: context.userId,
    };
    if (data.generationEnabled !== undefined) patch["generation_enabled"] = data.generationEnabled;
    if (data.monthlyBudgetCredits !== undefined)
      patch["monthly_budget_credits"] = data.monthlyBudgetCredits;
    const { error } = await context.supabase.from("ai_settings").update(patch).eq("id", true);
    if (error) throw Error("Não foi possível salvar.");
    await context.supabase
      .from("ai_admin_audit")
      .insert({ admin_id: context.userId, action: "update_ai_settings", details: data as never });
    return { ok: true };
  });
