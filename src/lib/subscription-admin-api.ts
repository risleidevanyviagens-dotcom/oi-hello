// API de administração comercial: assinaturas do plano pago.
// Substitui o `manageSubscription` antigo (que só devolvia "unavailable" e
// não tinha chamador). As operações de IA do admin continuam em
// `admin-management.ts` (`manageAdmin`) — aqui é só o comercial.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "../integrations/supabase/auth-middleware";

const listInput = z
  .object({
    userId: z.string().uuid().optional(),
    status: z.string().trim().min(1).max(64).optional(),
    planId: z
      .string()
      .regex(/^[a-z0-9-]{1,64}$/)
      .optional(),
    page: z.number().int().min(0).max(100000).default(0),
  })
  .strict();

const idInput = z.object({ id: z.string().uuid() }).strict();

const refundInput = z
  .object({
    paymentId: z.string().uuid(),
    amountCents: z.number().int().positive(),
  })
  .strict();

async function requireAdminUserId(context: { supabase: unknown; userId: string }) {
  const { requireAdmin } = await import("./admin-auth.server");
  await requireAdmin(context.supabase as never, context.userId);
  return context.userId;
}

export const adminListCommercialSubscriptions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => listInput.parse(input))
  .handler(async ({ context, data }) => {
    await requireAdminUserId(context);
    const { listCommercialSubscriptions, supabaseCommercialAdminStore } =
      await import("./commercial-admin.server");
    return listCommercialSubscriptions(supabaseCommercialAdminStore(), data);
  });

export const adminGetCommercialSubscription = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => idInput.parse(input))
  .handler(async ({ context, data }) => {
    await requireAdminUserId(context);
    const { getCommercialSubscription, supabaseCommercialAdminStore } =
      await import("./commercial-admin.server");
    const detail = await getCommercialSubscription(supabaseCommercialAdminStore(), data.id);
    if (!detail) throw Error("Assinatura não encontrada.");
    return detail;
  });

export const adminCancelCommercialSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => idInput.parse(input))
  .handler(async ({ context, data }) => {
    const adminId = await requireAdminUserId(context);
    const { cancelCommercialSubscription, supabaseCommercialAdminStore } =
      await import("./commercial-admin.server");
    const { configuredPaymentProvider } = await import("./payments.server");
    return cancelCommercialSubscription(
      supabaseCommercialAdminStore(),
      configuredPaymentProvider(),
      data.id,
      adminId,
    );
  });

export const adminRefundCommercialPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => refundInput.parse(input))
  .handler(async ({ context, data }) => {
    const adminId = await requireAdminUserId(context);
    const { refundCommercialPayment, supabaseCommercialAdminStore } =
      await import("./commercial-admin.server");
    const { configuredPaymentProvider } = await import("./payments.server");
    return refundCommercialPayment(
      supabaseCommercialAdminStore(),
      configuredPaymentProvider(),
      data.paymentId,
      data.amountCents,
      adminId,
    );
  });
