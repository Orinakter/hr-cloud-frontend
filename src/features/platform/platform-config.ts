import type { PlatformSubscriptionQuery } from "@/lib/api/billing";
import { centsToAmountInput, parseAmountToCents } from "@/lib/utils/format";
import type {
  AssignSubscriptionInput,
  BillingCycle,
  CreatePlanInput,
  CreatePriceInput,
  FeatureKey,
  PlatformPlan,
  PlatformPlanPrice,
  PlatformSubscription,
  SubscriptionStatus,
  UpdatePlanInput,
  UpdatePriceInput,
} from "@/types/api";

export const PLATFORM_PAGE_SIZE = 20;
export const PLATFORM_ORGANIZATION_ID_MAX_LENGTH = 100;

export const PLATFORM_PLAN_CODE_MIN_LENGTH = 2;
export const PLATFORM_PLAN_CODE_MAX_LENGTH = 30;
export const PLATFORM_PLAN_NAME_MIN_LENGTH = 2;
export const PLATFORM_PLAN_NAME_MAX_LENGTH = 80;
export const PLATFORM_PLAN_DESCRIPTION_MAX_LENGTH = 1000;
export const PLATFORM_PLAN_LIMIT_MAX = 100_000_000;
export const PLATFORM_PLAN_SORT_ORDER_MAX = 10_000;
export const PLATFORM_PRICE_AMOUNT_MAX_CENTS = 100_000_000;
export const PLATFORM_STRIPE_PRICE_ID_MAX_LENGTH = 255;

export const PLATFORM_FEATURE_VALUES = [
  "core_hr",
  "attendance",
  "leave",
  "documents",
  "basic_reports",
  "payroll",
  "recruitment",
  "performance",
  "workflows",
  "advanced_analytics",
  "automation",
  "audit_logs",
  "integrations",
  "api_access",
  "sso",
  "priority_support",
] as const satisfies readonly FeatureKey[];

export const PLATFORM_BILLING_CYCLE_VALUES = [
  "MONTHLY",
  "YEARLY",
] as const satisfies readonly BillingCycle[];

export const PLATFORM_SUBSCRIPTION_STATUS_VALUES = [
  "TRIALING",
  "ACTIVE",
  "PAST_DUE",
  "CANCELED",
  "EXPIRED",
] as const satisfies readonly SubscriptionStatus[];

export const PLATFORM_ASSIGN_BILLING_CYCLE_VALUES = [
  "NONE",
  ...PLATFORM_BILLING_CYCLE_VALUES,
] as const;

export type PlatformAssignBillingCycle =
  (typeof PLATFORM_ASSIGN_BILLING_CYCLE_VALUES)[number];

export const PLATFORM_SUBSCRIPTION_STATUS_FILTER_VALUES = [
  "all",
  ...PLATFORM_SUBSCRIPTION_STATUS_VALUES,
] as const;

export type PlatformSubscriptionStatusFilter =
  (typeof PLATFORM_SUBSCRIPTION_STATUS_FILTER_VALUES)[number];

export function isPlatformSubscriptionStatusFilter(
  value: string,
): value is PlatformSubscriptionStatusFilter {
  return (PLATFORM_SUBSCRIPTION_STATUS_FILTER_VALUES as readonly string[]).includes(value);
}

export function isPlatformSubscriptionStatus(value: string): value is SubscriptionStatus {
  return (PLATFORM_SUBSCRIPTION_STATUS_VALUES as readonly string[]).includes(value);
}

export function isPlatformBillingCycle(value: string): value is BillingCycle {
  return (PLATFORM_BILLING_CYCLE_VALUES as readonly string[]).includes(value);
}

export function isPlatformFeatureKey(value: string): value is FeatureKey {
  return (PLATFORM_FEATURE_VALUES as readonly string[]).includes(value);
}

export function isPlatformAssignBillingCycle(
  value: string,
): value is PlatformAssignBillingCycle {
  return (PLATFORM_ASSIGN_BILLING_CYCLE_VALUES as readonly string[]).includes(value);
}

/** Organization IDs are passed as a URL path segment to the assignment endpoint. */
export function isValidPlatformOrganizationId(value: string): boolean {
  return new RegExp(
    `^[A-Za-z0-9_-]{1,${PLATFORM_ORGANIZATION_ID_MAX_LENGTH}}$`,
  ).test(value.trim());
}

export function normalizePlatformPlanCode(value: string): string {
  return value.trim().toUpperCase();
}

/** Validates the immutable plan code format required by plan creation. */
export function isValidPlatformPlanCode(value: string): boolean {
  return /^[A-Z][A-Z0-9_]{1,29}$/.test(normalizePlatformPlanCode(value));
}

export function normalizePlatformCurrency(value: string): string {
  return value.trim().toUpperCase();
}

export function isValidPlatformCurrency(value: string): boolean {
  return /^[A-Z]{3}$/.test(normalizePlatformCurrency(value));
}

export function isValidOptionalLimitInput(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed === "") {
    return true;
  }
  if (!/^\d+$/.test(trimmed)) {
    return false;
  }
  const parsed = Number(trimmed);
  return parsed >= 1 && parsed <= PLATFORM_PLAN_LIMIT_MAX;
}

export function parseOptionalLimitInput(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed);
  return parsed >= 1 && parsed <= PLATFORM_PLAN_LIMIT_MAX ? parsed : null;
}

export function isValidSortOrderInput(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) {
    return false;
  }
  const parsed = Number(trimmed);
  return parsed >= 0 && parsed <= PLATFORM_PLAN_SORT_ORDER_MAX;
}

export function parseSortOrderInput(value: string): number {
  const trimmed = value.trim();
  if (!isValidSortOrderInput(trimmed)) {
    return 0;
  }
  return Number(trimmed);
}

export function isValidPriceAmountInput(value: string): boolean {
  const cents = parseAmountToCents(value);
  return cents !== null && cents >= 0 && cents <= PLATFORM_PRICE_AMOUNT_MAX_CENTS;
}

export function parsePriceAmountInput(value: string): number | null {
  const cents = parseAmountToCents(value);
  return cents !== null && cents >= 0 && cents <= PLATFORM_PRICE_AMOUNT_MAX_CENTS ? cents : null;
}

/** Validates a strict real-calendar `YYYY-MM-DD` date input value. */
export function isValidDateOnlyInput(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Converts a validated date input value to the ISO-8601 UTC midnight expected by the API. */
export function dateInputToIso(value: string): string | null {
  const trimmed = value.trim();
  if (!isValidDateOnlyInput(trimmed)) {
    return null;
  }
  return `${trimmed}T00:00:00.000Z`;
}

export interface PlatformPlanFormValues {
  code: string;
  name: string;
  description: string;
  maxEmployees: string;
  maxStorageMb: string;
  maxAdminSeats: string;
  sortOrder: string;
  features: FeatureKey[];
  isActive: boolean;
  isPublic: boolean;
  contactSales: boolean;
}

export interface PlatformPriceFormValues {
  billingCycle: BillingCycle;
  currency: string;
  amount: string;
  stripePriceId: string;
  isActive: boolean;
}

export interface PlatformAssignFormValues {
  planCode: string;
  status: SubscriptionStatus;
  billingCycle: PlatformAssignBillingCycle;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  trialEndsAt: string;
  gracePeriodEndsAt: string;
  cancelAtPeriodEnd: boolean;
}

export function createEmptyPlanFormValues(): PlatformPlanFormValues {
  return {
    code: "",
    name: "",
    description: "",
    maxEmployees: "",
    maxStorageMb: "",
    maxAdminSeats: "",
    sortOrder: "0",
    features: [],
    isActive: true,
    isPublic: true,
    contactSales: false,
  };
}

export function planToFormValues(plan: PlatformPlan): PlatformPlanFormValues {
  return {
    code: plan.code,
    name: plan.name,
    description: plan.description,
    maxEmployees: plan.maxEmployees === null ? "" : String(plan.maxEmployees),
    maxStorageMb: plan.maxStorageMb === null ? "" : String(plan.maxStorageMb),
    maxAdminSeats: plan.maxAdminSeats === null ? "" : String(plan.maxAdminSeats),
    sortOrder: String(plan.sortOrder),
    features: [...plan.features],
    isActive: plan.isActive,
    isPublic: plan.isPublic,
    contactSales: plan.contactSales,
  };
}

export function buildCreatePlanInput(values: PlatformPlanFormValues): CreatePlanInput {
  return {
    code: normalizePlatformPlanCode(values.code),
    name: values.name.trim(),
    description: values.description.trim(),
    maxEmployees: parseOptionalLimitInput(values.maxEmployees),
    maxStorageMb: parseOptionalLimitInput(values.maxStorageMb),
    maxAdminSeats: parseOptionalLimitInput(values.maxAdminSeats),
    features: [...values.features],
    isActive: values.isActive,
    isPublic: values.isPublic,
    contactSales: values.contactSales,
    sortOrder: parseSortOrderInput(values.sortOrder),
  };
}

export function buildUpdatePlanInput(values: PlatformPlanFormValues): UpdatePlanInput {
  return {
    name: values.name.trim(),
    description: values.description.trim(),
    maxEmployees: parseOptionalLimitInput(values.maxEmployees),
    maxStorageMb: parseOptionalLimitInput(values.maxStorageMb),
    maxAdminSeats: parseOptionalLimitInput(values.maxAdminSeats),
    features: [...values.features],
    isActive: values.isActive,
    isPublic: values.isPublic,
    contactSales: values.contactSales,
    sortOrder: parseSortOrderInput(values.sortOrder),
  };
}

export function createEmptyPriceFormValues(): PlatformPriceFormValues {
  return {
    billingCycle: "MONTHLY",
    currency: "USD",
    amount: "",
    stripePriceId: "",
    isActive: true,
  };
}

export function priceToFormValues(price: PlatformPlanPrice): PlatformPriceFormValues {
  return {
    billingCycle: price.billingCycle,
    currency: price.currency,
    amount: centsToAmountInput(price.amountCents),
    stripePriceId: price.stripePriceId ?? "",
    isActive: price.isActive,
  };
}

function normalizeStripePriceId(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function buildCreatePriceInput(values: PlatformPriceFormValues): CreatePriceInput {
  return {
    billingCycle: values.billingCycle,
    currency: normalizePlatformCurrency(values.currency),
    amountCents: parsePriceAmountInput(values.amount) ?? 0,
    stripePriceId: normalizeStripePriceId(values.stripePriceId),
    isActive: values.isActive,
  };
}

export function buildUpdatePriceInput(values: PlatformPriceFormValues): UpdatePriceInput {
  return {
    amountCents: parsePriceAmountInput(values.amount) ?? 0,
    stripePriceId: normalizeStripePriceId(values.stripePriceId),
    isActive: values.isActive,
  };
}

export function createEmptyAssignFormValues(): PlatformAssignFormValues {
  return {
    planCode: "",
    status: "ACTIVE",
    billingCycle: "MONTHLY",
    currentPeriodStart: "",
    currentPeriodEnd: "",
    trialEndsAt: "",
    gracePeriodEndsAt: "",
    cancelAtPeriodEnd: false,
  };
}

/**
 * Sends every assignment field so the backend upsert clears omitted values
 * (the API only updates keys that are present in the request).
 */
export function buildAssignSubscriptionInput(
  values: PlatformAssignFormValues,
): AssignSubscriptionInput {
  return {
    planCode: normalizePlatformPlanCode(values.planCode),
    status: values.status,
    billingCycle: values.billingCycle === "NONE" ? null : values.billingCycle,
    currentPeriodStart: dateInputToIso(values.currentPeriodStart),
    currentPeriodEnd: dateInputToIso(values.currentPeriodEnd),
    trialEndsAt: dateInputToIso(values.trialEndsAt),
    gracePeriodEndsAt: dateInputToIso(values.gracePeriodEndsAt),
    cancelAtPeriodEnd: values.cancelAtPeriodEnd,
  };
}

/** Returns a `YYYY-MM-DD` input value from a backend ISO timestamp, or an empty string. */
export function isoToDateInput(value: string | null | undefined): string {
  if (!value) {
    return "";
  }
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  if (!match || !isValidDateOnlyInput(match[1])) {
    return "";
  }
  return match[1];
}

export function buildAssignSubscriptionHref(
  organizationId: string,
  subscription?: PlatformSubscription | null,
): string {
  const base = `/platform/organizations/${encodeURIComponent(organizationId)}/subscription`;
  if (!subscription) {
    return base;
  }
  const params = new URLSearchParams();
  params.set("plan", subscription.plan.code);
  params.set("status", subscription.status);
  params.set("cycle", subscription.billingCycle ?? "NONE");
  const dates: Array<[string, string | null]> = [
    ["start", subscription.currentPeriodStart],
    ["end", subscription.currentPeriodEnd],
    ["trial", subscription.trialEndsAt],
    ["grace", subscription.gracePeriodEndsAt],
  ];
  for (const [key, raw] of dates) {
    const dateInput = isoToDateInput(raw);
    if (dateInput) {
      params.set(key, dateInput);
    }
  }
  params.set("cancel", subscription.cancelAtPeriodEnd ? "true" : "false");
  return `${base}?${params.toString()}`;
}

type SearchParamValue = string | string[] | undefined;

function firstSearchParam(value: SearchParamValue): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.find((entry) => typeof entry === "string");
  }
  return undefined;
}

/** Parses validated assignment prefill values from URL query parameters. */
export function parseAssignPrefillFromSearchParams(
  params: Record<string, SearchParamValue>,
): Partial<PlatformAssignFormValues> {
  const prefill: Partial<PlatformAssignFormValues> = {};

  const plan = firstSearchParam(params.plan);
  if (plan) {
    const normalizedPlan = normalizePlatformPlanCode(plan);
    if (/^[A-Z0-9_]{1,40}$/.test(normalizedPlan)) {
      prefill.planCode = normalizedPlan;
    }
  }

  const status = firstSearchParam(params.status);
  if (status && isPlatformSubscriptionStatus(status)) {
    prefill.status = status;
  }

  const cycle = firstSearchParam(params.cycle);
  if (cycle && isPlatformAssignBillingCycle(cycle)) {
    prefill.billingCycle = cycle;
  }

  const dateFields: Array<
    [
      "currentPeriodStart" | "currentPeriodEnd" | "trialEndsAt" | "gracePeriodEndsAt",
      string,
    ]
  > = [
    ["currentPeriodStart", "start"],
    ["currentPeriodEnd", "end"],
    ["trialEndsAt", "trial"],
    ["gracePeriodEndsAt", "grace"],
  ];
  for (const [field, paramKey] of dateFields) {
    const raw = firstSearchParam(params[paramKey]);
    if (raw && isValidDateOnlyInput(raw)) {
      prefill[field] = raw;
    }
  }

  const cancel = firstSearchParam(params.cancel);
  if (cancel === "true") {
    prefill.cancelAtPeriodEnd = true;
  } else if (cancel === "false") {
    prefill.cancelAtPeriodEnd = false;
  }

  return prefill;
}

/** Sanitizes prefill values and keeps the plan only if it exists in the loaded catalog. */
export function resolveAssignInitialValues(
  prefill: Partial<PlatformAssignFormValues> | undefined,
  plans: readonly PlatformPlan[],
): PlatformAssignFormValues {
  const base = createEmptyAssignFormValues();
  if (!prefill) {
    return base;
  }
  const merged: PlatformAssignFormValues = { ...base, ...prefill };

  if (merged.planCode) {
    const normalizedPlan = normalizePlatformPlanCode(merged.planCode);
    const planExists = plans.some((plan) => plan.code === normalizedPlan);
    merged.planCode = planExists ? normalizedPlan : "";
  }
  if (!isPlatformSubscriptionStatus(merged.status)) {
    merged.status = base.status;
  }
  if (!isPlatformAssignBillingCycle(merged.billingCycle)) {
    merged.billingCycle = base.billingCycle;
  }
  for (const field of [
    "currentPeriodStart",
    "currentPeriodEnd",
    "trialEndsAt",
    "gracePeriodEndsAt",
  ] as const) {
    if (merged[field] && !isValidDateOnlyInput(merged[field])) {
      merged[field] = "";
    }
  }
  return merged;
}

export interface PlatformSubscriptionsFilterInput {
  page: number;
  statusFilter: PlatformSubscriptionStatusFilter;
  planCode: string;
}

export function buildPlatformSubscriptionsQuery({
  page,
  statusFilter,
  planCode,
}: PlatformSubscriptionsFilterInput): PlatformSubscriptionQuery {
  const query: PlatformSubscriptionQuery = {
    page: Math.max(1, Math.trunc(page)),
    limit: PLATFORM_PAGE_SIZE,
  };
  if (statusFilter !== "all") {
    query.status = statusFilter;
  }
  const normalizedPlanCode = planCode.trim().toUpperCase();
  if (normalizedPlanCode && normalizedPlanCode !== "ALL") {
    query.planCode = normalizedPlanCode;
  }
  return query;
}

export function sortPlatformPlans(plans: readonly PlatformPlan[]): PlatformPlan[] {
  return [...plans].sort(
    (a, b) =>
      a.sortOrder - b.sortOrder ||
      a.createdAt.localeCompare(b.createdAt) ||
      a.name.localeCompare(b.name),
  );
}

export function sortPlatformPrices(
  prices: readonly PlatformPlanPrice[],
): PlatformPlanPrice[] {
  return [...prices].sort(
    (a, b) =>
      a.billingCycle.localeCompare(b.billingCycle) ||
      a.currency.localeCompare(b.currency),
  );
}
