import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DATE_FORMATS,
  formatWithDatePattern,
  getCurrencyLabel,
  getMonthLabel,
  getTimeZoneOptions,
  getWeekdayLabel,
  isDateFormatValue,
  isOnboardingStep,
  isSupportedLocaleValue,
  isValidTimeZone,
} from "@/features/onboarding/onboarding-config";
import {
  clearOnboardingCompleted,
  markOnboardingCompleted,
  readOnboardingCompleted,
  subscribeOnboardingCompleted,
} from "@/features/onboarding/onboarding-storage";
import {
  getPlanCurrencies,
  isContactSalesPlan,
  isFreePlan,
  normalizePlanCode,
  pickPlanCurrency,
  resolvePlanPrice,
  sortPlans,
} from "@/lib/utils/plans";
import type { PublicPlan } from "@/types/api";

function makePlan(overrides: Partial<PublicPlan>): PublicPlan {
  return {
    id: "plan-1",
    code: "STARTER",
    name: "Starter",
    description: "Starter plan",
    maxEmployees: 50,
    maxStorageMb: 1024,
    maxAdminSeats: 3,
    features: ["core_hr"],
    contactSales: false,
    sortOrder: 2,
    prices: [],
    ...overrides,
  };
}

const freePlan = makePlan({
  id: "plan-free",
  code: "FREE",
  name: "Free",
  sortOrder: 1,
  prices: [{ id: "p-free", billingCycle: "MONTHLY", currency: "usd", amountCents: 0 }],
});

const growthPlan = makePlan({
  id: "plan-growth",
  code: "GROWTH",
  name: "Growth",
  sortOrder: 3,
  prices: [
    { id: "p-growth-m-usd", billingCycle: "MONTHLY", currency: "USD", amountCents: 4900 },
    { id: "p-growth-m-eur", billingCycle: "MONTHLY", currency: "EUR", amountCents: 4500 },
    { id: "p-growth-y-usd", billingCycle: "YEARLY", currency: "USD", amountCents: 49_000 },
  ],
});

const enterprisePlan = makePlan({
  id: "plan-enterprise",
  code: "ENTERPRISE",
  name: "Enterprise",
  contactSales: true,
  sortOrder: 4,
});

describe("plan utilities", () => {
  it("normalizes plan codes using backend constraints", () => {
    expect(normalizePlanCode(" growth ")).toBe("GROWTH");
    expect(normalizePlanCode("")).toBeNull();
    expect(normalizePlanCode("bad code")).toBeNull();
    expect(normalizePlanCode("CODE!")).toBeNull();
    expect(normalizePlanCode("a".repeat(41))).toBeNull();
    expect(normalizePlanCode(undefined)).toBeNull();
  });

  it("sorts plans by sortOrder without mutating the input", () => {
    const input = [growthPlan, freePlan, enterprisePlan];
    expect(sortPlans(input).map((plan) => plan.code)).toEqual([
      "FREE",
      "GROWTH",
      "ENTERPRISE",
    ]);
    expect(input.map((plan) => plan.code)).toEqual(["GROWTH", "FREE", "ENTERPRISE"]);
  });

  it("collects sorted currencies and picks a supported currency", () => {
    const currencies = getPlanCurrencies([freePlan, growthPlan, enterprisePlan]);
    expect(currencies).toEqual(["EUR", "USD"]);
    expect(pickPlanCurrency(currencies, "eur")).toBe("EUR");
    expect(pickPlanCurrency(currencies, "GBP")).toBe("USD");
    expect(pickPlanCurrency(["EUR"], null)).toBe("EUR");
    expect(pickPlanCurrency([], null)).toBe("USD");
  });

  it("resolves cycle prices with currency preference and cycle fallback", () => {
    expect(resolvePlanPrice(growthPlan, "MONTHLY", "EUR")?.amountCents).toBe(4500);
    expect(resolvePlanPrice(growthPlan, "MONTHLY", "GBP")?.amountCents).toBe(4900);
    expect(resolvePlanPrice(growthPlan, "YEARLY", "EUR")?.amountCents).toBe(49_000);
    expect(resolvePlanPrice(enterprisePlan, "MONTHLY", "USD")).toBeNull();

    expect(isFreePlan(freePlan)).toBe(true);
    expect(isFreePlan(growthPlan)).toBe(false);
    expect(isContactSalesPlan(enterprisePlan, "MONTHLY", "USD")).toBe(true);
    expect(isContactSalesPlan(growthPlan, "YEARLY", "USD")).toBe(false);
    expect(isContactSalesPlan(growthPlan, "MONTHLY", "JPY")).toBe(false);
  });
});

describe("onboarding configuration helpers", () => {
  it("formats dates using each supported pattern", () => {
    const date = new Date(2026, 11, 31);
    const expected = {
      "YYYY-MM-DD": "2026-12-31",
      "DD/MM/YYYY": "31/12/2026",
      "MM/DD/YYYY": "12/31/2026",
      "DD-MM-YYYY": "31-12-2026",
    } as const;
    for (const format of DATE_FORMATS) {
      expect(formatWithDatePattern(date, format)).toBe(expected[format]);
    }
  });

  it("validates time zones and provides options with UTC", () => {
    expect(isValidTimeZone("Asia/Dhaka")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
    const zones = getTimeZoneOptions();
    expect(zones).toContain("UTC");
    expect(zones.length).toBeGreaterThan(0);
  });

  it("localizes weekday, month and currency labels", () => {
    expect(getWeekdayLabel(1, "en")).toBe("Mon");
    expect(getWeekdayLabel(1, "en", "long")).toBe("Monday");
    expect(getMonthLabel(12, "en")).toBe("December");
    expect(getCurrencyLabel("USD", "en")).toContain("USD");
  });

  it("narrows supported onboarding steps, locales and date formats", () => {
    expect(isOnboardingStep("profile")).toBe(true);
    expect(isOnboardingStep("plan")).toBe(true);
    expect(isOnboardingStep("complete")).toBe(false);
    expect(isOnboardingStep(null)).toBe(false);
    expect(isSupportedLocaleValue("bn")).toBe(true);
    expect(isSupportedLocaleValue("fr")).toBe(false);
    expect(isDateFormatValue("DD/MM/YYYY")).toBe(true);
    expect(isDateFormatValue("YYYY/MM/DD")).toBe(false);
  });
});

describe("onboarding completion storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it("marks, reads and clears completion per organization", () => {
    expect(readOnboardingCompleted("org-1")).toBe(false);
    markOnboardingCompleted("org-1");
    expect(readOnboardingCompleted("org-1")).toBe(true);
    expect(readOnboardingCompleted("org-2")).toBe(false);
    clearOnboardingCompleted("org-1");
    expect(readOnboardingCompleted("org-1")).toBe(false);
  });

  it("ignores malformed completion records", () => {
    window.localStorage.setItem("hrcloud:onboarding:v1:org-1", "{not-json");
    expect(readOnboardingCompleted("org-1")).toBe(false);
    window.localStorage.setItem(
      "hrcloud:onboarding:v1:org-1",
      JSON.stringify({ completed: false, completedAt: "2026-01-01" }),
    );
    expect(readOnboardingCompleted("org-1")).toBe(false);
    window.localStorage.setItem(
      "hrcloud:onboarding:v1:org-1",
      JSON.stringify({ completed: true, completedAt: 123 }),
    );
    expect(readOnboardingCompleted("org-1")).toBe(false);
  });

  it("notifies subscribers when completion changes", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeOnboardingCompleted(listener);
    markOnboardingCompleted("org-1");
    expect(listener).toHaveBeenCalledTimes(1);
    clearOnboardingCompleted("org-1");
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    markOnboardingCompleted("org-1");
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
