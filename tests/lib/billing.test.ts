import { afterEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  ACTIVE_SUBSCRIPTION_STATUSES,
  computeStorageLimitBytes,
  computeStorageUsagePercent,
  computeUsagePercent,
  getPlanActionKind,
  getStatusBadgeVariant,
  hasActivePaidSubscription,
  isCheckoutFeedbackConfirmed,
  isPaidPlanCode,
  isPortalAvailable,
  isSafeBillingRedirectUrl,
  normalizeCheckoutFeedback,
  reasonTranslationKey,
  resolveUsageTone,
} from "@/features/billing/billing-config";
import { resolveBillingError } from "@/features/billing/billing-errors";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  isSafeExternalRedirectUrl,
  redirectToExternal,
} from "@/lib/utils/redirect";
import type { PublicPlan, SubscriptionOverview, SubscriptionStatus } from "@/types/api";

function makeOverview(
  overrides: Partial<SubscriptionOverview> = {},
): SubscriptionOverview {
  return {
    organizationId: "org-1",
    plan: {
      id: "plan-growth",
      code: "GROWTH",
      name: "Growth",
      description: "Growing teams",
      contactSales: false,
      features: ["core_hr", "payroll"],
    },
    subscription: {
      id: "sub-1",
      status: "ACTIVE",
      billingCycle: "MONTHLY",
      currency: "USD",
      currentPeriodStart: "2026-01-01T00:00:00.000Z",
      currentPeriodEnd: "2026-02-01T00:00:00.000Z",
      trialEndsAt: null,
      gracePeriodEndsAt: null,
      cancelAtPeriodEnd: false,
      canceledAt: null,
    },
    fallbackToFree: false,
    reason: "ACTIVE_SUBSCRIPTION",
    features: ["core_hr", "payroll"],
    limits: { maxEmployees: 50, maxStorageMb: 1024, maxAdminSeats: 5 },
    usage: {
      employees: { current: 12, limit: 50, remaining: 38 },
      adminSeats: { current: 2, limit: 5, remaining: 3 },
      storage: {
        usedBytes: 1024 * 1024,
        limitMb: 1024,
        limitBytes: 1024 * 1024 * 1024,
        remainingBytes: 1024 * 1024 * 1023,
      },
    },
    ...overrides,
  };
}

function makePlan(overrides: Partial<PublicPlan> = {}): PublicPlan {
  return {
    id: "plan-growth",
    code: "GROWTH",
    name: "Growth",
    description: "Growing teams",
    maxEmployees: 50,
    maxStorageMb: 1024,
    maxAdminSeats: 5,
    features: ["core_hr"],
    contactSales: false,
    sortOrder: 2,
    prices: [
      { id: "price-1", billingCycle: "MONTHLY", currency: "USD", amountCents: 4900 },
      { id: "price-2", billingCycle: "YEARLY", currency: "USD", amountCents: 49000 },
    ],
    ...overrides,
  };
}

const translateEn = createTranslator<Record<string, unknown>, "subscription">({
  locale: "en",
  messages: enMessages,
  namespace: "subscription",
});

describe("billing-config", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("normalizes checkout feedback query values", () => {
    expect(normalizeCheckoutFeedback("success")).toBe("success");
    expect(normalizeCheckoutFeedback(" SUCCESS ")).toBe("success");
    expect(normalizeCheckoutFeedback("cancelled")).toBe("cancelled");
    expect(normalizeCheckoutFeedback("canceled")).toBe("cancelled");
    expect(normalizeCheckoutFeedback("failed")).toBeNull();
    expect(normalizeCheckoutFeedback(undefined)).toBeNull();
    expect(normalizeCheckoutFeedback(null)).toBeNull();
  });

  it("accepts only absolute https redirect URLs", () => {
    expect(isSafeExternalRedirectUrl("https://checkout.stripe.com/c/pay/abc")).toBe(true);
    expect(isSafeExternalRedirectUrl("https://billing.stripe.com/session")).toBe(true);
    expect(isSafeExternalRedirectUrl("http://checkout.stripe.com/c/pay/abc")).toBe(false);
    expect(isSafeExternalRedirectUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeExternalRedirectUrl("//evil.example/redirect")).toBe(false);
    expect(isSafeExternalRedirectUrl("/relative/path")).toBe(false);
    expect(isSafeExternalRedirectUrl("")).toBe(false);
    expect(isSafeExternalRedirectUrl("not a url")).toBe(false);

    expect(isSafeBillingRedirectUrl("https://billing.stripe.com/session")).toBe(true);
    expect(isSafeBillingRedirectUrl("http://billing.stripe.com/session")).toBe(false);
  });

  it("redirects through window.location.assign", () => {
    const assign = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign },
    });
    try {
      redirectToExternal("https://checkout.stripe.com/c/pay/abc");
      expect(assign).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/abc");
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    }
  });

  it("identifies paid plan codes", () => {
    expect(isPaidPlanCode("GROWTH")).toBe(true);
    expect(isPaidPlanCode("growth")).toBe(true);
    expect(isPaidPlanCode("FREE")).toBe(false);
    expect(isPaidPlanCode(" free ")).toBe(false);
    expect(isPaidPlanCode("")).toBe(false);
  });

  it("detects active paid subscriptions only from server-confirmed statuses", () => {
    expect(ACTIVE_SUBSCRIPTION_STATUSES).toEqual(["ACTIVE", "TRIALING", "PAST_DUE"]);

    for (const status of ["ACTIVE", "TRIALING", "PAST_DUE"] as SubscriptionStatus[]) {
      expect(
        hasActivePaidSubscription(
          makeOverview({
            subscription: { ...makeOverview().subscription!, status },
          }),
        ),
      ).toBe(true);
    }

    for (const status of ["CANCELED", "EXPIRED"] as SubscriptionStatus[]) {
      expect(
        hasActivePaidSubscription(
          makeOverview({
            subscription: { ...makeOverview().subscription!, status },
          }),
        ),
      ).toBe(false);
    }

    const base = makeOverview();
    expect(hasActivePaidSubscription(base)).toBe(true);
    expect(isCheckoutFeedbackConfirmed(base)).toBe(true);

    const canceling = makeOverview({
      subscription: { ...base.subscription!, cancelAtPeriodEnd: true },
    });
    expect(hasActivePaidSubscription(canceling)).toBe(true);

    const fallback = makeOverview({
      fallbackToFree: true,
      reason: "FALLBACK_FREE",
      plan: { ...base.plan, code: "FREE", name: "Free" },
    });
    expect(hasActivePaidSubscription(fallback)).toBe(false);
    expect(isPortalAvailable(fallback)).toBe(true);
    expect(isCheckoutFeedbackConfirmed(fallback)).toBe(false);

    const freePlan = makeOverview({
      plan: { ...base.plan, code: "FREE", name: "Free" },
      subscription: null,
      reason: "DEFAULT_FREE",
    });
    expect(hasActivePaidSubscription(freePlan)).toBe(false);
    expect(isPortalAvailable(freePlan)).toBe(false);
    expect(isCheckoutFeedbackConfirmed(freePlan)).toBe(false);
    expect(isCheckoutFeedbackConfirmed(null)).toBe(false);
  });

  it("maps subscription statuses to badge variants and reasons to translation keys", () => {
    expect(getStatusBadgeVariant("TRIALING")).toBe("info");
    expect(getStatusBadgeVariant("ACTIVE")).toBe("success");
    expect(getStatusBadgeVariant("PAST_DUE")).toBe("warning");
    expect(getStatusBadgeVariant("CANCELED")).toBe("muted");
    expect(getStatusBadgeVariant("EXPIRED")).toBe("danger");
    expect(reasonTranslationKey("FALLBACK_FREE")).toBe("overview.reasons.FALLBACK_FREE");
  });

  it("computes usage percentages, storage limits and tones", () => {
    expect(computeUsagePercent(12, 50)).toBe(24);
    expect(computeUsagePercent(0, 0)).toBe(0);
    expect(computeUsagePercent(3, 0)).toBe(100);
    expect(computeUsagePercent(-5, 10)).toBe(0);
    expect(computeUsagePercent(5, null)).toBeNull();
    expect(computeUsagePercent(Number.NaN, 10)).toBeNull();

    expect(computeStorageLimitBytes(2048, 10)).toBe(2048);
    expect(computeStorageLimitBytes(null, 2)).toBe(2 * 1024 * 1024);
    expect(computeStorageLimitBytes(null, null)).toBeNull();

    expect(computeStorageUsagePercent(512, 1024, null)).toBe(50);
    expect(computeStorageUsagePercent(512, null, 1)).toBeCloseTo(0.048828125);
    expect(computeStorageUsagePercent(512, null, null)).toBeNull();

    expect(resolveUsageTone(null)).toBe("teal");
    expect(resolveUsageTone(0)).toBe("teal");
    expect(resolveUsageTone(79.9)).toBe("teal");
    expect(resolveUsageTone(80)).toBe("warning");
    expect(resolveUsageTone(99.9)).toBe("warning");
    expect(resolveUsageTone(100)).toBe("danger");
    expect(resolveUsageTone(140)).toBe("danger");
  });

  it("classifies plan card actions", () => {
    const base = {
      plan: makePlan(),
      currentPlanCode: "FREE",
      billingCycle: "MONTHLY" as const,
      currency: "USD",
      activePaidSubscription: false,
    };

    expect(getPlanActionKind({ ...base, currentPlanCode: "GROWTH" })).toBe("current");
    expect(getPlanActionKind({ ...base, currentPlanCode: "growth" })).toBe("current");
    expect(getPlanActionKind(base)).toBe("checkout");
    expect(getPlanActionKind({ ...base, activePaidSubscription: true })).toBe("change_plan");
    expect(
      getPlanActionKind({
        ...base,
        plan: makePlan({ contactSales: true }),
      }),
    ).toBe("contact_sales");
    expect(
      getPlanActionKind({
        ...base,
        currentPlanCode: "GROWTH",
        plan: makePlan({ code: "FREE", name: "Free", contactSales: false }),
      }),
    ).toBe("free");
    expect(
      getPlanActionKind({
        ...base,
        billingCycle: "YEARLY",
        plan: makePlan({ prices: [base.plan.prices[0]!] }),
      }),
    ).toBe("unavailable");
  });
});

describe("billing-errors", () => {
  it("localizes known API codes in every locale", () => {
    const error = new ApiError({
      status: 409,
      code: "SUBSCRIPTION_ALREADY_ACTIVE",
      message: "Backend detail",
    });

    expect(resolveBillingError(error, translateEn)).toBe(
      enMessages.subscription.errors.codes.SUBSCRIPTION_ALREADY_ACTIVE,
    );

    const translateBn = createTranslator<Record<string, unknown>, "subscription">({
      locale: "bn",
      messages: bnMessages,
      namespace: "subscription",
    });
    expect(resolveBillingError(error, translateBn)).toBe(
      bnMessages.subscription.errors.codes.SUBSCRIPTION_ALREADY_ACTIVE,
    );

    const translateHi = createTranslator<Record<string, unknown>, "subscription">({
      locale: "hi",
      messages: hiMessages,
      namespace: "subscription",
    });
    expect(resolveBillingError(error, translateHi)).toBe(
      hiMessages.subscription.errors.codes.SUBSCRIPTION_ALREADY_ACTIVE,
    );
  });

  it("falls back to network, backend message and generic errors", () => {
    expect(resolveBillingError(new NetworkError(), translateEn)).toBe(
      enMessages.subscription.errors.network,
    );
    expect(
      resolveBillingError(
        new ApiError({ status: 500, code: "UNKNOWN", message: "Server exploded" }),
        translateEn,
      ),
    ).toBe("Server exploded");
    expect(resolveBillingError("boom", translateEn)).toBe(
      enMessages.subscription.errors.generic,
    );
  });
});
