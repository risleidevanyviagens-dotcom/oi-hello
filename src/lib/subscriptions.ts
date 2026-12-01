import { z } from "zod";
const integer = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const planSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    priceCents: integer,
    interval: z.enum(["monthly", "quarterly", "semiannual", "annual"]),
    textLimit: integer,
    imageLimit: integer,
    trialDays: integer,
    enabled: z.boolean(),
    features: z.array(z.string().max(120)).max(100),
  })
  .strict();
export const couponSchema = z
  .object({
    code: z.string().trim().min(1).max(64),
    discount: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("percent"), value: z.number().int().min(1).max(100) }),
      z.object({ kind: z.literal("fixed"), value: integer.positive() }),
    ]),
    expiresAt: z.iso.datetime(),
    maxUses: integer.positive(),
    enabled: z.boolean(),
  })
  .strict();
export type Plan = z.infer<typeof planSchema>;
export type Coupon = z.infer<typeof couponSchema>;
export type Subscription = {
  userId: string;
  planId: string | null;
  status: "active" | "trial" | "expired" | "cancelled" | "suspended";
  source: "manual" | "trial" | "payment";
  startsAt: string;
  endsAt: string;
};
export function accessAllowed(s: Subscription | null, now: number): boolean {
  if (!s || !s.userId || !Number.isFinite(now) || !["active", "trial"].includes(s.status))
    return false;
  const start = Date.parse(s.startsAt),
    end = Date.parse(s.endsAt);
  return Number.isFinite(start) && Number.isFinite(end) && start <= now && now < end;
}
export function effectiveStatus(s: Subscription, now: number): Subscription["status"] {
  if (
    (s.status === "active" || s.status === "trial") &&
    Number.isFinite(Date.parse(s.endsAt)) &&
    Date.parse(s.endsAt) <= now
  )
    return "expired";
  return s.status;
}
export const adminCommandSchema = z.discriminatedUnion("action", [
  z
    .object({ action: z.literal("savePlan"), id: z.string().uuid().optional(), plan: planSchema })
    .strict(),
  z
    .object({
      action: z.literal("saveCoupon"),
      id: z.string().uuid().optional(),
      coupon: couponSchema,
    })
    .strict(),
  z
    .object({
      action: z.literal("grantAccess"),
      userId: z.string().uuid(),
      planId: z.string().uuid(),
      endsAt: z.iso.datetime(),
      source: z.enum(["manual", "trial"]),
    })
    .strict(),
  z.object({ action: z.literal("suspendAccess"), userId: z.string().uuid() }).strict(),
  z.object({ action: z.literal("cancelAccess"), userId: z.string().uuid() }).strict(),
]);
export type AdminCommand = z.infer<typeof adminCommandSchema>;
