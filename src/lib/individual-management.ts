import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "../integrations/supabase/auth-middleware";
import { availableCredits, individualCommand, individualDatabase } from "./individual-access";
import type { Grant } from "./individual-access";

export const getIndividualAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ user: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin(context.supabase as never, context.userId);
    const db = individualDatabase(context.supabase);
    const [grants, permissions] = await Promise.all([
      db.from("ai_credit_grants").select("*").eq("user_id", data.user).order("created_at"),
      db.from("user_ai_tool_permissions").select("operation,enabled").eq("user_id", data.user),
    ]);
    if (grants.error || permissions.error) throw Error("Consulta individual indisponível.");
    const rows = await Promise.all(
      ((grants.data ?? []) as Grant[]).map(async (grant) => {
        const usage = await db
          .from("ai_credit_consumptions")
          .select("id", { count: "exact", head: true })
          .eq("grant_id", grant.id);
        if (usage.error || usage.count === null) throw Error("Saldo indisponível.");
        return { ...grant, available: availableCredits(grant, usage.count, Date.now()) };
      }),
    );
    return {
      grants: rows,
      permissions: (permissions.data ?? []) as { operation: string; enabled: boolean }[],
    };
  });

export const manageIndividualAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => individualCommand.parse(input))
  .handler(async ({ context, data }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    await requireAdmin(context.supabase as never, context.userId);
    const db = individualDatabase(context.supabase);
    const result =
      data.action === "permission"
        ? await db.rpc("admin_manage_ai_tool_permission", {
            p_user_id: data.user,
            p_operation: data.operation,
            p_enabled: data.enabled,
            p_reason: data.reason,
          })
        : await db.rpc(
            "admin_manage_ai_credits",
            data.action === "grant"
              ? {
                  p_action: "grant",
                  p_user_id: data.user,
                  p_kind: data.kind,
                  p_quantity: data.quantity,
                  p_reason: data.reason,
                  p_expires_at: data.expires,
                }
              : { p_action: "revoke", p_grant_id: data.grant, p_reason: data.reason },
          );
    if (result.error || !result.data) throw Error("Alteração individual não realizada.");
    return { ok: true };
  });
