import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { modelSelectionSchema, validateModelSelection } from "./ai-models";
import { requireSupabaseAuth } from "../integrations/supabase/auth-middleware";

export const getAdminData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin(context.supabase as never, context.userId);
    const { supabaseAdmin } = await import("../integrations/supabase/client.server");
    const [users, plans, assignments, settings, models, operations] = await Promise.all([
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 100 }),
      context.supabase.from("ai_plans").select("*").limit(100),
      context.supabase.from("user_ai_plans").select("*").limit(1000),
      context.supabase.from("ai_settings").select("*").single(),
      context.supabase.from("ai_models").select("*"),
      context.supabase
        .from("ai_operations")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    if ([users, plans, assignments, settings, models, operations].some((r) => r.error))
      throw Error("Não foi possível consultar os dados administrativos.");
    return {
      users: users.data.users.map((u) => ({
        id: u.id,
        email: u.email ?? "",
        created: u.created_at,
      })),
      plans: plans.data ?? [],
      assignments: assignments.data ?? [],
      settings: settings.data,
      models: models.data ?? [],
      operations: (operations.data ?? []).map((o) => ({
        id: o.id,
        user: o.user_id,
        operation: o.operation,
        status: o.status,
        estimated: o.estimated_credits,
        actual: o.actual_credits,
        date: o.created_at,
      })),
    };
  });

const commandSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("plan"),
    id: z.string().regex(/^[a-z0-9-]{1,64}$/),
    name: z.string().trim().min(1).max(100),
    text_limit: z.number().int().min(0).max(100000),
    image_limit: z.number().int().min(0).max(100000),
    enabled: z.boolean(),
  }),
  z.object({
    action: z.literal("assign"),
    user_id: z.string().uuid(),
    plan_id: z.string().regex(/^[a-z0-9-]{1,64}$/),
    status: z.enum(["active", "trial", "suspended", "cancelled"]),
    ends_at: z.string().datetime(),
  }),
  z.object({ action: z.literal("disable") }),
  z.object({ action: z.literal("budget"), credits: z.literal(0) }).strict(),
  modelSelectionSchema,
]);

export const manageAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => commandSchema.parse(input))
  .handler(async ({ context, data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin(context.supabase as never, context.userId);
    const db = context.supabase;
    const audit = await db.from("ai_admin_audit").insert({
      admin_id: context.userId,
      action: "attempt_" + data.action,
      details: data,
    });
    if (audit.error) throw Error("Não foi possível registrar a alteração.");
    if (data.action === "plan") {
      const { action: _action, ...plan } = data;
      const { error } = await db.from("ai_plans").upsert(plan);
      if (error) throw Error("Não foi possível salvar o plano.");
    } else if (data.action === "assign") {
      const { action: _action, ...assignment } = data;
      const { supabaseAdmin } = await import("../integrations/supabase/client.server");
      const user = await supabaseAdmin.auth.admin.getUserById(assignment.user_id);
      if (user.error || !user.data.user) throw Error("Usuária não encontrada.");
      const { error } = await db.from("user_ai_plans").upsert({
        ...assignment,
        starts_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      if (error) throw Error("Não foi possível atualizar o acesso.");
    } else if (data.action === "model") {
      const selection = validateModelSelection(data);
      const { data: settings, error: settingsError } = await db
        .from("ai_settings")
        .select("generation_enabled, monthly_budget_credits")
        .single();
      if (
        settingsError ||
        !settings ||
        settings.generation_enabled ||
        settings.monthly_budget_credits !== 0
      )
        throw Error("Bloqueie a IA e zere o orçamento antes de selecionar modelos.");
      const { error } = await db.from("ai_models").upsert({
        kind: selection.kind,
        model: selection.model,
        enabled: false,
        updated_at: new Date().toISOString(),
      });
      if (error) throw Error("Não foi possível salvar o modelo.");
    } else {
      const { data: saved, error } = await db
        .from("ai_settings")
        .update({
          generation_enabled: false,
          monthly_budget_credits: 0,
          updated_by: context.userId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", true)
        .select("generation_enabled, monthly_budget_credits")
        .single();
      if (error || !saved || saved.generation_enabled || saved.monthly_budget_credits !== 0)
        throw Error("Não foi possível confirmar o orçamento zerado e o bloqueio da IA.");
    }
    return { ok: true };
  });

export const getAdminHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ page: z.number().int().min(0).max(100000) }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin(context.supabase as never, context.userId);
    const {
      data: rows,
      error,
      count,
    } = await context.supabase
      .from("ai_operations")
      .select(
        "id,user_id,operation,kind,model,status,estimated_credits,actual_credits,created_at",
        {
          count: "exact",
        },
      )
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(data.page * 50, data.page * 50 + 49);
    if (error || count === null) throw Error("Não foi possível consultar o histórico.");
    return { rows: rows ?? [], count };
  });
