import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "../integrations/supabase/auth-middleware";
import { adminCommandSchema } from "./subscriptions";
export const manageSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => adminCommandSchema.parse(input))
  .handler(async ({ context }) => {
    const { requireAdmin } = await import("./admin-auth.server");
    const admin = await requireAdmin(context.supabase as never, context.userId);
    if (admin.userId !== context.userId) throw Error("Acesso administrativo não autorizado.");
    // No persistence until Lovable provisions protected tables and transactional commands.
    return {
      status: "unavailable" as const,
      message: "Gerenciamento de assinaturas aguarda integração do banco de dados.",
    };
  });
