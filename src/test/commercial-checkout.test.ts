import { describe, it, expect } from "vitest";
import {
  buildCheckoutReference,
  decideExistingSubscription,
  decideSyncSubscription,
} from "../lib/commercial-checkout.server";
import type { ExistingSubscription } from "../lib/commercial-checkout.server";

function existing(overrides: Partial<ExistingSubscription> = {}): ExistingSubscription {
  return {
    id: "sub-1",
    status: "pending",
    period_end: null,
    provider_subscription_id: "pre-1",
    cancel_at_period_end: false,
    ...overrides,
  };
}

describe("buildCheckoutReference", () => {
  it("uses only allowed characters and fits the 64-char limit", () => {
    const reference = buildCheckoutReference("a1b2c3d4-e5f6-7890-abcd-ef1234567890", 1796000000000);
    expect(reference).toMatch(/^cv-[a-z0-9-]+$/);
    expect(reference.length).toBeLessThanOrEqual(64);
    expect(reference.startsWith("cv-a1b2c3d4-")).toBe(true);
  });

  it("differs between two moments", () => {
    const userId = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
    expect(buildCheckoutReference(userId, 1796000000000)).not.toBe(
      buildCheckoutReference(userId, 1796000001000),
    );
  });
});

describe("decideExistingSubscription", () => {
  it("creates when there is no subscription", async () => {
    expect(await decideExistingSubscription(null, Date.now(), async () => null)).toEqual({
      action: "create",
    });
  });

  it("blocks when the subscription is active with a future period", async () => {
    expect(
      await decideExistingSubscription(
        existing({
          status: "active",
          period_end: "2027-02-10T10:00:00Z",
          provider_subscription_id: "pre-1",
        }),
        Date.parse("2027-01-10T10:00:00Z"),
        async () => null,
      ),
    ).toEqual({ action: "blocked" });
  });

  it("creates when the active period already ended", async () => {
    expect(
      await decideExistingSubscription(
        existing({ status: "active", period_end: "2027-01-10T10:00:00Z" }),
        Date.parse("2027-02-10T10:00:00Z"),
        async () => null,
      ),
    ).toEqual({ action: "create" });
  });

  it("resumes the pending checkout while the preapproval is still pending", async () => {
    expect(
      await decideExistingSubscription(existing(), Date.now(), async () => "https://mp/checkout"),
    ).toEqual({ action: "resume", checkoutUrl: "https://mp/checkout" });
  });

  it("waits when the pending preapproval was already authorized", async () => {
    expect(await decideExistingSubscription(existing(), Date.now(), async () => null)).toEqual({
      action: "waiting",
    });
  });

  it("creates again after a suspended or cancelled subscription", async () => {
    for (const status of ["suspended", "cancelled", "expired"]) {
      expect(
        await decideExistingSubscription(
          existing({ status, provider_subscription_id: "pre-1" }),
          Date.now(),
          async () => null,
        ),
      ).toEqual({ action: "create" });
    }
  });
});

describe("decideSyncSubscription", () => {
  it("reports no-subscription when there is no subscription", () => {
    expect(decideSyncSubscription(null)).toEqual({ action: "no-subscription" });
  });

  it("reports already-active when the subscription is active", () => {
    expect(decideSyncSubscription(existing({ status: "active" }))).toEqual({
      action: "already-active",
    });
  });

  it("reports no-provider-subscription when there is no preapproval id", () => {
    expect(decideSyncSubscription(existing({ provider_subscription_id: null }))).toEqual({
      action: "no-provider-subscription",
    });
  });

  it("syncs a pending subscription with a preapproval id", () => {
    expect(decideSyncSubscription(existing())).toEqual({ action: "sync" });
  });

  it("syncs suspended or cancelled subscriptions with a preapproval id", () => {
    for (const status of ["suspended", "cancelled", "expired"]) {
      expect(decideSyncSubscription(existing({ status }))).toEqual({ action: "sync" });
    }
  });
});
