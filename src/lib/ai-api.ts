import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "../integrations/supabase/auth-middleware";
import { requestSchema } from "./ai-contract";
export const requestAI = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => requestSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { configuredInfrastructure, buildContext, executeAI } =
      await import("./ai-service.server");
    const infra = configuredInfrastructure();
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
