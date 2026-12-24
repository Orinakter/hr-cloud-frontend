import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import type {
  PlatformPlan,
  PlatformPlanPrice,
  PlatformSubscription,
} from "@/types/api";
import {
  PLATFORM_ASSIGN_BILLING_CYCLE_VALUES,
  buildAssignSubscriptionHref,
  buildAssignSubscriptionInput,
  buildCreatePlanInput,
  buildCreatePriceInput,
  buildPlatformSubscriptionsQuery,
  buildUpdatePlanInput,
  buildUpdatePriceInput,
  createEmptyAssignFormValues,
  createEmptyPlanFormValues,
  createEmptyPriceFormValues,
  dateInputToIso,
  isPlatformAssignBillingCycle,
  isPlatformFeatureKey,
  isPlatformSubscriptionStatus,
  isPlatformSubscriptionStatusFilter,
  isValidDateOnlyInput,
  isValidOptionalLimitInput,
  isValidPlatformCurrency,
  isValidPlatformOrganizationId,
  isValidPlatformPlanCode,
  isValidPriceAmountInput,
  isValidSortOrderInput,
  isoToDateInput,
  parseAssignPrefillFromSearchParams,
  parseOptionalLimitInput,
  parsePriceAmountInput,
  parseSortOrderInput,
  planToFormValues,
  priceToFormValues,
  resolveAssignInitialValues,
  sortPlatformPlans,
  sortPlatformPrices,
} from "@/features/platform/platform-config";
import { resolvePlatformError } from "@/features/platform/platform-errors";
import {
  createPlatformAssignSchema,
  createPlatformPlanSchema,
  createPlatformPriceSchema,
} from "@/features/platform/platform-schemas";

const translateEn = createTranslator<Record<string, unknown>, "platform">({
  locale: "en",
  messages: enMessages,
  namespace: "platform",
});

const translateBn = createTranslator<Record<string, unknown>, "platform">({
  locale: "bn",
  messages: bnMessages,
  namespace: "platform",
});

const translateHi = createTranslator<Record<string, unknown>, "platform">({
  locale: "hi",
  messages: hiMessages,
  namespace: "platform",
});

function flattenKeys(value: unknown, prefix = ""): Record<string, string> {
  if (typeof value === "string") {
    return { [prefix]: value };
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, child] of Object.entries(value)) {
    const nextPrefix = prefix ? `${prefix}.${key}` : key;
    Object.assign(result, flattenKeys(child, nextPrefix));
  }
  return result;
}

function extractPlaceholders(value: string): string[] {
  return [...value.matchAll(/\{([a-zA-Z0-9_]+)\}/g)]
    .map((match) => match[1])
    .sort();
}

function makePlan(overrides: Partial<PlatformPlan> = {}): PlatformPlan {
  return {
    id: "plan-growth",
    code: "GROWTH",
    name: "Growth",
    description: "For growing teams",
    maxEmployees: 50,
    maxStorageMb: null,
    maxAdminSeats: 3,
    features: ["core_hr", "payroll"],
    contactSales: false,
    sortOrder: 2,
    isPublic: true,
    isActive: true,
    subscriptionCount: 4,
    prices: [],
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    ...overrides,
  };
}

function makePrice(overrides: Partial<PlatformPlanPrice> = {}): PlatformPlanPrice {
  return {
    id: "price-growth-monthly",
    billingCycle: "MONTHLY",
    currency: "USD",
    amountCents: 4900,
    stripePriceId: "price_123",
    isActive: true,
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    ...overrides,
  };
}

function makeSubscription(
  overrides: Partial<PlatformSubscription> = {},
): PlatformSubscription {
  return {
    id: "sub-1",
    organization: {
      id: "org-alpha",
      name: "Alpha Labs",
      slug: "alpha-labs",
    },
    plan: {
      id: "plan-growth",
      code: "GROWTH",
      name: "Growth",
    },
    status: "ACTIVE",
    billingCycle: "MONTHLY",
    currency: "USD",
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    currentPeriodStart: "2026-01-01T00:00:00.000Z",
    currentPeriodEnd: "2026-02-01T00:00:00.000Z",
    trialEndsAt: null,
    gracePeriodEndsAt: null,
    cancelAtPeriodEnd: false,
    canceledAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("platform catalog parity", () => {
  it("keeps identical keys and placeholders across en, bn, and hi", () => {
    const enPlatform = flattenKeys(enMessages.platform);
    const bnPlatform = flattenKeys(bnMessages.platform);
    const hiPlatform = flattenKeys(hiMessages.platform);

    expect(Object.keys(bnPlatform).sort()).toEqual(Object.keys(enPlatform).sort());
    expect(Object.keys(hiPlatform).sort()).toEqual(Object.keys(enPlatform).sort());

    for (const [key, enValue] of Object.entries(enPlatform)) {
      expect(enValue.trim().length, key).toBeGreaterThan(0);
      expect(bnPlatform[key].trim().length, key).toBeGreaterThan(0);
      expect(hiPlatform[key].trim().length, key).toBeGreaterThan(0);
      expect(extractPlaceholders(bnPlatform[key]), key).toEqual(
        extractPlaceholders(enValue),
      );
      expect(extractPlaceholders(hiPlatform[key]), key).toEqual(
        extractPlaceholders(enValue),
      );
    }
  });

  it("provides localized metadata for every platform route", () => {
    const metaKeys = [
      "platform",
      "platformPlans",
      "platformSubscriptions",
      "platformAssign",
    ] as const;
    for (const key of metaKeys) {
      for (const locale of ["en", "bn", "hi"] as const) {
        const messages =
          locale === "en" ? enMessages : locale === "bn" ? bnMessages : hiMessages;
        expect(messages.meta.pages[key].title.trim().length).toBeGreaterThan(0);
        expect(messages.meta.pages[key].description.trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe("platform configuration helpers", () => {
  it("validates plan codes, currencies, limits, sort order and amounts", () => {
    expect(isValidPlatformPlanCode("AB")).toBe(true);
    expect(isValidPlatformPlanCode("growth_plus")).toBe(true);
    expect(isValidPlatformPlanCode(" A1 ")).toBe(true);
    expect(isValidPlatformPlanCode("A")).toBe(false);
    expect(isValidPlatformPlanCode("1AB")).toBe(false);
    expect(isValidPlatformPlanCode(`A${"B".repeat(30)}`)).toBe(false);

    expect(isValidPlatformCurrency("usd")).toBe(true);
    expect(isValidPlatformCurrency("US")).toBe(false);
    expect(isValidPlatformCurrency("US1")).toBe(false);

    expect(isValidOptionalLimitInput("")).toBe(true);
    expect(isValidOptionalLimitInput(" 1 ")).toBe(true);
    expect(isValidOptionalLimitInput("100000000")).toBe(true);
    expect(isValidOptionalLimitInput("0")).toBe(false);
    expect(isValidOptionalLimitInput("100000001")).toBe(false);
    expect(isValidOptionalLimitInput("1.5")).toBe(false);
    expect(parseOptionalLimitInput("")).toBeNull();
    expect(parseOptionalLimitInput("42")).toBe(42);
    expect(parseOptionalLimitInput("0")).toBeNull();

    expect(isValidSortOrderInput("0")).toBe(true);
    expect(isValidSortOrderInput("10000")).toBe(true);
    expect(isValidSortOrderInput("10001")).toBe(false);
    expect(isValidSortOrderInput("")).toBe(false);
    expect(parseSortOrderInput("250")).toBe(250);
    expect(parseSortOrderInput("bad")).toBe(0);

    expect(isValidPriceAmountInput("0")).toBe(true);
    expect(isValidPriceAmountInput("49.99")).toBe(true);
    expect(isValidPriceAmountInput("1,234.50")).toBe(true);
    expect(isValidPriceAmountInput("1000000.00")).toBe(true);
    expect(isValidPriceAmountInput("1000000.01")).toBe(false);
    expect(isValidPriceAmountInput("1.234")).toBe(false);
    expect(isValidPriceAmountInput("-5")).toBe(false);
    expect(parsePriceAmountInput("49.99")).toBe(4999);
    expect(parsePriceAmountInput("bad")).toBeNull();
  });

  it("validates strict calendar dates and converts them to UTC midnight", () => {
    expect(isValidDateOnlyInput("2024-02-29")).toBe(true);
    expect(isValidDateOnlyInput("2026-02-29")).toBe(false);
    expect(isValidDateOnlyInput("2026-13-01")).toBe(false);
    expect(isValidDateOnlyInput("2026-1-1")).toBe(false);
    expect(dateInputToIso("2026-03-15")).toBe("2026-03-15T00:00:00.000Z");
    expect(dateInputToIso("2026-02-30")).toBeNull();
    expect(isoToDateInput("2026-03-15T12:30:00.000Z")).toBe("2026-03-15");
    expect(isoToDateInput("not-a-date")).toBe("");
    expect(isoToDateInput(null)).toBe("");
  });

  it("guards enum values, organization IDs and billing-cycle options", () => {
    expect(isPlatformSubscriptionStatus("ACTIVE")).toBe(true);
    expect(isPlatformSubscriptionStatus("active")).toBe(false);
    expect(isPlatformSubscriptionStatusFilter("all")).toBe(true);
    expect(isPlatformSubscriptionStatusFilter("CANCELED")).toBe(true);
    expect(isPlatformSubscriptionStatusFilter("UNKNOWN")).toBe(false);
    expect(isPlatformFeatureKey("core_hr")).toBe(true);
    expect(isPlatformFeatureKey("unknown_feature")).toBe(false);
    expect(PLATFORM_ASSIGN_BILLING_CYCLE_VALUES).toEqual([
      "NONE",
      "MONTHLY",
      "YEARLY",
    ]);
    expect(isPlatformAssignBillingCycle("NONE")).toBe(true);
    expect(isPlatformAssignBillingCycle("WEEKLY")).toBe(false);

    expect(isValidPlatformOrganizationId("org-123_ABC")).toBe(true);
    expect(isValidPlatformOrganizationId("  org-123  ")).toBe(true);
    expect(isValidPlatformOrganizationId("")).toBe(false);
    expect(isValidPlatformOrganizationId("org/123")).toBe(false);
    expect(isValidPlatformOrganizationId("org 123")).toBe(false);
    expect(isValidPlatformOrganizationId("a".repeat(101))).toBe(false);
  });

  it("builds plan create and update payloads from form values", () => {
    const values = {
      ...createEmptyPlanFormValues(),
      code: "  growth_plus ",
      name: "  Growth Plus  ",
      description: "  More capacity  ",
      maxEmployees: "50",
      maxStorageMb: " ",
      maxAdminSeats: "3",
      sortOrder: "4",
      features: ["core_hr", "payroll"] as const,
      isActive: false,
      isPublic: true,
      contactSales: true,
    };
    const mutableValues = { ...values, features: [...values.features] };

    expect(buildCreatePlanInput(mutableValues)).toEqual({
      code: "GROWTH_PLUS",
      name: "Growth Plus",
      description: "More capacity",
      maxEmployees: 50,
      maxStorageMb: null,
      maxAdminSeats: 3,
      features: ["core_hr", "payroll"],
      isActive: false,
      isPublic: true,
      contactSales: true,
      sortOrder: 4,
    });

    const updateInput = buildUpdatePlanInput(mutableValues);
    expect(updateInput).toEqual({
      name: "Growth Plus",
      description: "More capacity",
      maxEmployees: 50,
      maxStorageMb: null,
      maxAdminSeats: 3,
      features: ["core_hr", "payroll"],
      isActive: false,
      isPublic: true,
      contactSales: true,
      sortOrder: 4,
    });
    expect(updateInput).not.toHaveProperty("code");
    expect(updateInput.features).not.toBe(mutableValues.features);

    const plan = makePlan();
    expect(planToFormValues(plan)).toEqual({
      code: "GROWTH",
      name: "Growth",
      description: "For growing teams",
      maxEmployees: "50",
      maxStorageMb: "",
      maxAdminSeats: "3",
      sortOrder: "2",
      features: ["core_hr", "payroll"],
      isActive: true,
      isPublic: true,
      contactSales: false,
    });
  });

  it("builds price create and update payloads from form values", () => {
    const createValues = {
      ...createEmptyPriceFormValues(),
      billingCycle: "YEARLY" as const,
      currency: " eur ",
      amount: "490.00",
      stripePriceId: "  price_abc  ",
      isActive: false,
    };
    expect(buildCreatePriceInput(createValues)).toEqual({
      billingCycle: "YEARLY",
      currency: "EUR",
      amountCents: 49000,
      stripePriceId: "price_abc",
      isActive: false,
    });

    expect(
      buildCreatePriceInput({
        ...createValues,
        stripePriceId: "   ",
        isActive: true,
      }),
    ).toEqual({
      billingCycle: "YEARLY",
      currency: "EUR",
      amountCents: 49000,
      stripePriceId: null,
      isActive: true,
    });

    expect(
      buildUpdatePriceInput({
        ...createEmptyPriceFormValues(),
        amount: "59.00",
        stripePriceId: " ",
        isActive: false,
      }),
    ).toEqual({
      amountCents: 5900,
      stripePriceId: null,
      isActive: false,
    });

    expect(priceToFormValues(makePrice({ amountCents: 1250 }))).toEqual({
      billingCycle: "MONTHLY",
      currency: "USD",
      amount: "12.50",
      stripePriceId: "price_123",
      isActive: true,
    });
    expect(priceToFormValues(makePrice({ stripePriceId: null })).stripePriceId).toBe("");
  });

  it("serializes assignment payloads with explicit nulls for cleared fields", () => {
    expect(
      buildAssignSubscriptionInput({
        planCode: " growth ",
        status: "PAST_DUE",
        billingCycle: "NONE",
        currentPeriodStart: "",
        currentPeriodEnd: "",
        trialEndsAt: "",
        gracePeriodEndsAt: "",
        cancelAtPeriodEnd: true,
      }),
    ).toEqual({
      planCode: "GROWTH",
      status: "PAST_DUE",
      billingCycle: null,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      trialEndsAt: null,
      gracePeriodEndsAt: null,
      cancelAtPeriodEnd: true,
    });

    expect(
      buildAssignSubscriptionInput({
        ...createEmptyAssignFormValues(),
        planCode: "GROWTH",
        status: "ACTIVE",
        billingCycle: "YEARLY",
        currentPeriodStart: "2026-01-01",
        currentPeriodEnd: "2027-01-01",
        trialEndsAt: "2026-01-15",
        gracePeriodEndsAt: "2027-01-08",
      }),
    ).toEqual({
      planCode: "GROWTH",
      status: "ACTIVE",
      billingCycle: "YEARLY",
      currentPeriodStart: "2026-01-01T00:00:00.000Z",
      currentPeriodEnd: "2027-01-01T00:00:00.000Z",
      trialEndsAt: "2026-01-15T00:00:00.000Z",
      gracePeriodEndsAt: "2027-01-08T00:00:00.000Z",
      cancelAtPeriodEnd: false,
    });
  });

  it("builds assignment links and parses only validated prefill query values", () => {
    const subscription = makeSubscription({
      plan: { id: "plan-growth", code: "GROWTH", name: "Growth" },
      status: "ACTIVE",
      billingCycle: "YEARLY",
      currentPeriodStart: "2026-01-01T00:00:00.000Z",
      currentPeriodEnd: "2027-01-01T00:00:00.000Z",
      trialEndsAt: null,
      gracePeriodEndsAt: "2027-01-08T00:00:00.000Z",
      cancelAtPeriodEnd: true,
    });
    const href = buildAssignSubscriptionHref("org/alpha", subscription);
    expect(href.startsWith("/platform/organizations/org%2Falpha/subscription?")).toBe(true);
    const query = new URLSearchParams(href.split("?")[1]);
    expect(query.get("plan")).toBe("GROWTH");
    expect(query.get("status")).toBe("ACTIVE");
    expect(query.get("cycle")).toBe("YEARLY");
    expect(query.get("start")).toBe("2026-01-01");
    expect(query.get("end")).toBe("2027-01-01");
    expect(query.get("trial")).toBeNull();
    expect(query.get("grace")).toBe("2027-01-08");
    expect(query.get("cancel")).toBe("true");

    expect(buildAssignSubscriptionHref("org-alpha")).toBe(
      "/platform/organizations/org-alpha/subscription",
    );
    const clearedHref = buildAssignSubscriptionHref(
      "org-alpha",
      makeSubscription({ billingCycle: null, cancelAtPeriodEnd: false }),
    );
    const clearedQuery = new URLSearchParams(clearedHref.split("?")[1]);
    expect(clearedQuery.get("cycle")).toBe("NONE");
    expect(clearedQuery.get("cancel")).toBe("false");

    const prefill = parseAssignPrefillFromSearchParams({
      plan: "growth",
      status: "PAST_DUE",
      cycle: "NONE",
      start: "2026-01-01",
      end: "2026-02-30",
      trial: ["2026-01-15", "2026-02-15"],
      grace: "bad-date",
      cancel: "true",
      ignored: "value",
    });
    expect(prefill).toEqual({
      planCode: "GROWTH",
      status: "PAST_DUE",
      billingCycle: "NONE",
      currentPeriodStart: "2026-01-01",
      trialEndsAt: "2026-01-15",
      cancelAtPeriodEnd: true,
    });

    expect(
      parseAssignPrefillFromSearchParams({
        plan: "bad plan!",
        status: "UNKNOWN",
        cycle: "WEEKLY",
        start: "not-a-date",
        cancel: "maybe",
      }),
    ).toEqual({});
  });

  it("sanitizes assignment prefill and checks the plan against loaded plans", () => {
    const plans = [makePlan()];
    expect(resolveAssignInitialValues(undefined, plans)).toEqual(
      createEmptyAssignFormValues(),
    );

    expect(
      resolveAssignInitialValues(
        {
          planCode: "missing_plan",
          status: "ACTIVE",
          billingCycle: "NONE",
          currentPeriodStart: "2026-01-01",
          currentPeriodEnd: "2026-03-01",
        },
        plans,
      ),
    ).toEqual({
      ...createEmptyAssignFormValues(),
      planCode: "",
      billingCycle: "NONE",
      currentPeriodStart: "2026-01-01",
      currentPeriodEnd: "2026-03-01",
    });

    expect(
      resolveAssignInitialValues(
        {
          planCode: "growth",
          currentPeriodStart: "2026-02-30",
        },
        plans,
      ),
    ).toEqual({
      ...createEmptyAssignFormValues(),
      planCode: "GROWTH",
    });
  });

  it("builds subscription list queries and sorts plans and prices deterministically", () => {
    expect(
      buildPlatformSubscriptionsQuery({
        page: 0,
        statusFilter: "all",
        planCode: "   ",
      }),
    ).toEqual({ page: 1, limit: 20 });

    expect(
      buildPlatformSubscriptionsQuery({
        page: 2,
        statusFilter: "PAST_DUE",
        planCode: " growth ",
      }),
    ).toEqual({ page: 2, limit: 20, status: "PAST_DUE", planCode: "GROWTH" });

    expect(
      buildPlatformSubscriptionsQuery({
        page: 3,
        statusFilter: "ACTIVE",
        planCode: "ALL",
      }),
    ).toEqual({ page: 3, limit: 20, status: "ACTIVE" });

    const plans = [
      makePlan({ id: "b", code: "B", name: "Beta", sortOrder: 2 }),
      makePlan({
        id: "a",
        code: "A",
        name: "Alpha",
        sortOrder: 1,
        createdAt: "2026-01-05T00:00:00.000Z",
      }),
      makePlan({
        id: "c",
        code: "C",
        name: "Charlie",
        sortOrder: 2,
        createdAt: "2026-01-01T00:00:00.000Z",
      }),
    ];
    expect(sortPlatformPlans(plans).map((plan) => plan.code)).toEqual([
      "A",
      "C",
      "B",
    ]);

    const prices = [
      makePrice({ id: "yearly-usd", billingCycle: "YEARLY", currency: "USD" }),
      makePrice({ id: "monthly-usd", billingCycle: "MONTHLY", currency: "USD" }),
      makePrice({ id: "monthly-eur", billingCycle: "MONTHLY", currency: "EUR" }),
    ];
    expect(sortPlatformPrices(prices).map((price) => price.id)).toEqual([
      "monthly-eur",
      "monthly-usd",
      "yearly-usd",
    ]);
  });
});

describe("platform schemas", () => {
  const planSchema = createPlatformPlanSchema(translateEn);
  const priceSchema = createPlatformPriceSchema(translateEn);
  const assignSchema = createPlatformAssignSchema(translateEn);

  const validPlan = {
    code: "GROWTH_PLUS",
    name: "Growth Plus",
    description: "Extra capacity",
    maxEmployees: "100000000",
    maxStorageMb: "",
    maxAdminSeats: "5",
    sortOrder: "10000",
    features: ["core_hr", "payroll"],
    isActive: true,
    isPublic: false,
    contactSales: false,
  };

  it("validates plan forms with localized messages", () => {
    expect(planSchema.safeParse(validPlan).success).toBe(true);
    expect(planSchema.safeParse({ ...validPlan, code: "1BAD" }).success).toBe(false);
    expect(planSchema.safeParse({ ...validPlan, maxEmployees: "0" }).success).toBe(false);
    expect(planSchema.safeParse({ ...validPlan, sortOrder: "10001" }).success).toBe(false);
    expect(planSchema.safeParse({ ...validPlan, name: "A" }).success).toBe(false);
    expect(
      planSchema.safeParse({ ...validPlan, features: ["core_hr", "core_hr"] }).success,
    ).toBe(false);

    const blankResult = planSchema.safeParse({
      ...validPlan,
      code: " ",
      name: " ",
    });
    expect(blankResult.success).toBe(false);
    if (!blankResult.success) {
      expect(blankResult.error.issues.map((issue) => issue.message)).toContain(
        enMessages.platform.plans.validation.codeRequired,
      );
      expect(blankResult.error.issues.map((issue) => issue.message)).toContain(
        enMessages.platform.plans.validation.nameRequired,
      );
    }
  });

  it("validates price forms with localized messages", () => {
    const validPrice = {
      billingCycle: "MONTHLY",
      currency: "usd",
      amount: "49.99",
      stripePriceId: "price_123",
      isActive: true,
    };
    expect(priceSchema.safeParse(validPrice).success).toBe(true);
    expect(priceSchema.safeParse({ ...validPrice, billingCycle: "WEEKLY" }).success).toBe(
      false,
    );
    expect(priceSchema.safeParse({ ...validPrice, currency: "US" }).success).toBe(false);
    expect(priceSchema.safeParse({ ...validPrice, amount: "1000000.01" }).success).toBe(
      false,
    );
    expect(
      priceSchema.safeParse({ ...validPrice, stripePriceId: "x".repeat(256) }).success,
    ).toBe(false);

    const invalidResult = priceSchema.safeParse({
      ...validPrice,
      amount: "not-money",
    });
    expect(invalidResult.success).toBe(false);
    if (!invalidResult.success) {
      expect(invalidResult.error.issues[0]?.message).toBe(
        enMessages.platform.plans.priceValidation.amountInvalid,
      );
    }
  });

  it("validates assignment forms including date order", () => {
    const validAssign = {
      ...createEmptyAssignFormValues(),
      planCode: "GROWTH",
    };
    expect(assignSchema.safeParse(validAssign).success).toBe(true);
    expect(assignSchema.safeParse({ ...validAssign, planCode: "" }).success).toBe(false);
    expect(assignSchema.safeParse({ ...validAssign, status: "UNKNOWN" }).success).toBe(
      false,
    );
    expect(assignSchema.safeParse({ ...validAssign, billingCycle: "WEEKLY" }).success).toBe(
      false,
    );
    expect(
      assignSchema.safeParse({ ...validAssign, currentPeriodStart: "2026-02-30" })
        .success,
    ).toBe(false);

    const reversed = assignSchema.safeParse({
      ...validAssign,
      currentPeriodStart: "2026-03-10",
      currentPeriodEnd: "2026-03-09",
    });
    expect(reversed.success).toBe(false);
    if (!reversed.success) {
      const issue = reversed.error.issues.find(
        (entry) => entry.path[0] === "currentPeriodEnd",
      );
      expect(issue?.message).toBe(enMessages.platform.assign.validation.periodOrder);
    }
    expect(
      assignSchema.safeParse({
        ...validAssign,
        currentPeriodStart: "2026-03-10",
        currentPeriodEnd: "2026-03-10",
      }).success,
    ).toBe(true);
  });
});

describe("platform error resolution", () => {
  it("localizes known API codes across locales", () => {
    const planInUse = new ApiError({
      status: 409,
      code: "PLAN_IN_USE",
      message: "Plan is used by 3 subscriptions",
    });
    expect(resolvePlatformError(planInUse, translateEn)).toBe(
      enMessages.platform.errors.codes.PLAN_IN_USE,
    );
    expect(resolvePlatformError(planInUse, translateBn)).toBe(
      bnMessages.platform.errors.codes.PLAN_IN_USE,
    );
    expect(resolvePlatformError(planInUse, translateHi)).toBe(
      hiMessages.platform.errors.codes.PLAN_IN_USE,
    );

    const priceExists = new ApiError({
      status: 409,
      code: "PRICE_ALREADY_EXISTS",
      message: "Price already exists",
    });
    expect(resolvePlatformError(priceExists, translateEn)).toBe(
      enMessages.platform.errors.codes.PRICE_ALREADY_EXISTS,
    );

    const forbidden = new ApiError({
      status: 403,
      code: "FORBIDDEN",
      message: "Forbidden",
    });
    expect(resolvePlatformError(forbidden, translateEn)).toBe(
      enMessages.platform.errors.codes.FORBIDDEN,
    );
  });

  it("falls back to network, backend and generic messages", () => {
    expect(resolvePlatformError(new NetworkError(), translateEn)).toBe(
      enMessages.platform.errors.network,
    );
    expect(
      resolvePlatformError(
        new ApiError({
          status: 500,
          code: "SOMETHING_NEW",
          message: "Backend detail",
        }),
        translateEn,
      ),
    ).toBe("Backend detail");
    expect(resolvePlatformError(new Error("unexpected"), translateEn)).toBe(
      enMessages.platform.errors.generic,
    );
    expect(resolvePlatformError("boom", translateEn)).toBe(
      enMessages.platform.errors.generic,
    );
  });
});
