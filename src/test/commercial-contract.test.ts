import { describe, expect, it } from "vitest";
import {
  commercialPlanSchema,
  couponSchema,
  discountedPrice,
  hasCommercialAccess,
} from "../lib/commercial-contract";
import { configuredPaymentProvider } from "../lib/payments.server";

describe("commercial configuration", () => {
  const draft = {
    id: "draft",
    name: "Draft",
    monthlyPriceCents: null,
    annualPriceCents: null,
    benefits: [],
    enabled: false,
  };
  it("allows unpriced drafts but not unpriced active plans", () => {
    expect(commercialPlanSchema.safeParse(draft).success).toBe(true);
    expect(commercialPlanSchema.safeParse({ ...draft, enabled: true }).success).toBe(false);
  });
  it("rejects negative prices", () => {
    expect(commercialPlanSchema.safeParse({ ...draft, monthlyPriceCents: -1 }).success).toBe(false);
  });
  it("calculates discounts in integer cents without negative totals", () => {
    expect(discountedPrice(101, { kind: "percent", value: 50 })).toBe(51);
    expect(discountedPrice(100, { kind: "fixed", value: 200 })).toBe(0);
  });
  it("rejects invalid coupons", () => {
    expect(couponSchema.shape.discount.safeParse({ kind: "percent", value: 101 }).success).toBe(
      false,
    );
  });
  it("denies expired and suspended subscriptions", () => {
    const now = Date.parse("2026-01-01T00:00:00Z");
    expect(hasCommercialAccess("active", "2026-02-01T00:00:00Z", now)).toBe(true);
    expect(hasCommercialAccess("active", "2026-01-01T00:00:00Z", now)).toBe(false);
    expect(hasCommercialAccess("suspended", "2026-02-01T00:00:00Z", now)).toBe(false);
  });
  it("has no configured payment provider without credentials", () => {
    delete process.env["MERCADO_PAGO_ACCESS_TOKEN"];
    expect(configuredPaymentProvider()).toBeNull();
  });
});
