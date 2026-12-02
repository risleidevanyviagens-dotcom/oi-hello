import { z } from "zod";

const money = z.number().int().min(0).max(100000000);
export const commercialPlanSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{1,64}$/),
    name: z.string().trim().min(1).max(100),
    monthlyPriceCents: money.nullable(),
    annualPriceCents: money.nullable(),
    benefits: z.array(z.string().trim().min(1).max(300)).max(50),
    enabled: z.boolean(),
  })
  .strict()
  .refine((p) => !p.enabled || p.monthlyPriceCents !== null || p.annualPriceCents !== null, {
    message: "Configure um preço antes de publicar o plano.",
  });

export const couponSchema = z
  .object({
    code: z.string().regex(/^[A-Z0-9-]{1,40}$/),
    discount: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("percent"), value: z.number().int().min(1).max(100) }),
      z.object({ kind: z.literal("fixed"), value: money.min(1) }),
    ]),
    expiresAt: z.string().datetime(),
    maxUses: z.number().int().positive().max(1000000),
    enabled: z.boolean(),
  })
  .strict();

export type CommercialPlan = z.infer<typeof commercialPlanSchema>;
export type Coupon = z.infer<typeof couponSchema>;
export type SubscriptionStatus = "pending" | "active" | "suspended" | "cancelled" | "expired";

export function hasCommercialAccess(status: SubscriptionStatus, endsAt: string, now: number) {
  return status === "active" && Number.isFinite(now) && Date.parse(endsAt) > now;
}

export function discountedPrice(priceCents: number, discount: Coupon["discount"]) {
  const price = money.parse(priceCents);
  const validated = couponSchema.shape.discount.parse(discount);
  const reduction =
    validated.kind === "percent" ? Math.floor((price * validated.value) / 100) : validated.value;
  return Math.max(0, price - reduction);
}
