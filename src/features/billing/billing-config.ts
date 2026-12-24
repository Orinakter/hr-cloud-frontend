import { isFreePlan, resolvePlanPrice } from "@/lib/utils/plans";
import { isSafeExternalRedirectUrl } from "@/lib/utils/redirect";
import type {
  BillingCycle,
  PublicPlan,
  SubscriptionOverview,
  SubscriptionReason,
  SubscriptionStatus,
} from "@/types/api";

export const ACTIVE_SUBSCRIPTION_STATUSES = [
  "ACTIVE",
  "TRIALING",
  "PAST_DUE",
] as const;

export type ActiveSubscriptionStatus = (typeof ACTIVE_SUBSCRIPTION_STATUSES)[number];

export type CheckoutFeedback = "success" | "cancelled" | null;

export type StatusBadgeVariant =
  | "success"
  | "info"
  | "warning"
  | "danger"
  | "muted";

export type PlanActionKind =
  | "current"
  | "contact_sales"
  | "free"
  | "unavailable"
  | "checkout"
  | "change_plan";

export type UsageTone = "teal" | "warning" | "danger";

export interface PlanSelection {
  planCode: string;
  planName: string;
  billingCycle: BillingCycle;
  currency: string;
}

export function normalizeCheckoutFeedback(
  value: string | null | undefined,
): CheckoutFeedback {
  const normalized = value?.trim().toLowerCase();
  if (normalized === "success") {
    return "success";
  }
  if (normalized === "cancelled" || normalized === "canceled") {
    return "cancelled";
  }
  return null;
}

/** Only backend-provided HTTPS checkout/portal URLs may be used for redirects. */
export function isSafeBillingRedirectUrl(url: string): boolean {
  return isSafeExternalRedirectUrl(url);
}

export function isPaidPlanCode(code: string): boolean {
  const normalized = code.trim().toUpperCase();
  return normalized.length > 0 && normalized !== "FREE";
}

function isActiveStatus(status: SubscriptionStatus): boolean {
  return (ACTIVE_SUBSCRIPTION_STATUSES as readonly SubscriptionStatus[]).includes(status);
}

/**
 * True when the overview reflects an active paid plan that is likely managed by
 * Stripe. Cancellation at period end keeps the subscription active until the end.
 */
export function hasActivePaidSubscription(overview: SubscriptionOverview): boolean {
  if (!overview.subscription || overview.fallbackToFree) {
    return false;
  }
  return isActiveStatus(overview.subscription.status) && isPaidPlanCode(overview.plan.code);
}

/** Portal is useful for active paid subscriptions and organizations that had paid plans. */
export function isPortalAvailable(overview: SubscriptionOverview): boolean {
  return hasActivePaidSubscription(overview) || overview.fallbackToFree;
}

/** Server-confirmed active paid subscription; never derived from checkout query params. */
export function isCheckoutFeedbackConfirmed(
  overview: SubscriptionOverview | null | undefined,
): boolean {
  return overview ? hasActivePaidSubscription(overview) : false;
}

export function getStatusBadgeVariant(status: SubscriptionStatus): StatusBadgeVariant {
  switch (status) {
    case "ACTIVE":
      return "success";
    case "TRIALING":
      return "info";
    case "PAST_DUE":
      return "warning";
    case "EXPIRED":
      return "danger";
    case "CANCELED":
      return "muted";
  }
}

export function reasonTranslationKey(reason: SubscriptionReason): `overview.reasons.${SubscriptionReason}` {
  return `overview.reasons.${reason}`;
}

/** Returns a 0-100+ percentage, or null when the limit is unlimited/invalid. */
export function computeUsagePercent(current: number, limit: number | null): number | null {
  if (limit === null || !Number.isFinite(current) || !Number.isFinite(limit)) {
    return null;
  }
  const safeCurrent = Math.max(0, current);
  if (limit <= 0) {
    return safeCurrent > 0 ? 100 : 0;
  }
  return (safeCurrent / limit) * 100;
}

export function computeStorageLimitBytes(
  limitBytes: number | null,
  limitMb: number | null,
): number | null {
  if (limitBytes !== null) {
    return limitBytes;
  }
  if (limitMb !== null) {
    return limitMb * 1024 * 1024;
  }
  return null;
}

export function computeStorageUsagePercent(
  usedBytes: number,
  limitBytes: number | null,
  limitMb: number | null,
): number | null {
  return computeUsagePercent(usedBytes, computeStorageLimitBytes(limitBytes, limitMb));
}

export function resolveUsageTone(percent: number | null): UsageTone {
  if (percent === null) {
    return "teal";
  }
  if (percent >= 100) {
    return "danger";
  }
  if (percent >= 80) {
    return "warning";
  }
  return "teal";
}

export interface PlanActionContext {
  plan: PublicPlan;
  currentPlanCode: string | null;
  billingCycle: BillingCycle;
  currency: string;
  activePaidSubscription: boolean;
}

export function getPlanActionKind({
  plan,
  currentPlanCode,
  billingCycle,
  currency,
  activePaidSubscription,
}: PlanActionContext): PlanActionKind {
  const code = plan.code.trim().toUpperCase();
  if (currentPlanCode && code === currentPlanCode.trim().toUpperCase()) {
    return "current";
  }
  if (plan.contactSales) {
    return "contact_sales";
  }
  if (isFreePlan(plan)) {
    return "free";
  }
  if (!resolvePlanPrice(plan, billingCycle, currency)) {
    return "unavailable";
  }
  return activePaidSubscription ? "change_plan" : "checkout";
}
