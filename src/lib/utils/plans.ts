import type { BillingCycle, FeatureKey, PublicPlan, PublicPlanPrice } from "@/types/api";

/** Translation keys under the `pricingPage` namespace for each plan feature. */
export const PLAN_FEATURE_LABEL_KEYS: Record<FeatureKey, string> = {
  core_hr: "features.core_hr",
  attendance: "features.attendance",
  leave: "features.leave",
  documents: "features.documents",
  basic_reports: "features.basic_reports",
  payroll: "features.payroll",
  recruitment: "features.recruitment",
  performance: "features.performance",
  workflows: "features.workflows",
  advanced_analytics: "features.advanced_analytics",
  automation: "features.automation",
  audit_logs: "features.audit_logs",
  integrations: "features.integrations",
  api_access: "features.api_access",
  sso: "features.sso",
  priority_support: "features.priority_support",
};

/** Normalizes a plan code to the backend's `^[A-Z0-9_]{1,40}$` format. */
export function normalizePlanCode(value: string | null | undefined): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim().toUpperCase();
  return /^[A-Z0-9_]{1,40}$/.test(trimmed) ? trimmed : null;
}

/** Returns plans ordered by the backend-provided `sortOrder`. */
export function sortPlans(plans: readonly PublicPlan[]): PublicPlan[] {
  return [...plans].sort((a, b) => a.sortOrder - b.sortOrder);
}

/** Returns the sorted unique currencies offered across the given plans. */
export function getPlanCurrencies(plans: readonly PublicPlan[]): string[] {
  const unique = new Set<string>();
  for (const plan of plans) {
    for (const price of plan.prices) {
      unique.add(price.currency.toUpperCase());
    }
  }
  return [...unique].sort();
}

/** Picks a supported currency, preferring the given one then USD then the first available. */
export function pickPlanCurrency(
  currencies: readonly string[],
  preferred?: string | null,
): string {
  const normalized = preferred?.toUpperCase();
  if (normalized && currencies.includes(normalized)) {
    return normalized;
  }
  if (currencies.includes("USD")) {
    return "USD";
  }
  return currencies[0] ?? "USD";
}

/** Finds the price for a billing cycle, preferring the requested currency. */
export function resolvePlanPrice(
  plan: PublicPlan,
  cycle: BillingCycle,
  currency: string,
): PublicPlanPrice | null {
  const normalizedCurrency = currency.toUpperCase();
  return (
    plan.prices.find(
      (price) =>
        price.billingCycle === cycle && price.currency.toUpperCase() === normalizedCurrency,
    ) ??
    plan.prices.find((price) => price.billingCycle === cycle) ??
    null
  );
}

export function isFreePlan(plan: PublicPlan): boolean {
  return plan.code.toUpperCase() === "FREE";
}

export function isContactSalesPlan(
  plan: PublicPlan,
  billingCycle: BillingCycle,
  currency: string,
): boolean {
  return plan.contactSales || resolvePlanPrice(plan, billingCycle, currency) === null;
}
