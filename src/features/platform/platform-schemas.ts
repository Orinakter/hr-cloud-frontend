import { z } from "zod";
import type { useTranslations } from "next-intl";
import {
  PLATFORM_BILLING_CYCLE_VALUES,
  PLATFORM_ASSIGN_BILLING_CYCLE_VALUES,
  PLATFORM_FEATURE_VALUES,
  PLATFORM_PLAN_CODE_MAX_LENGTH,
  PLATFORM_PLAN_CODE_MIN_LENGTH,
  PLATFORM_PLAN_DESCRIPTION_MAX_LENGTH,
  PLATFORM_PLAN_NAME_MAX_LENGTH,
  PLATFORM_PLAN_NAME_MIN_LENGTH,
  PLATFORM_STRIPE_PRICE_ID_MAX_LENGTH,
  PLATFORM_SUBSCRIPTION_STATUS_VALUES,
  isValidDateOnlyInput,
  isValidOptionalLimitInput,
  isValidPlatformCurrency,
  isValidPlatformPlanCode,
  isValidPriceAmountInput,
  isValidSortOrderInput,
} from "./platform-config";

type PlatformTranslator = ReturnType<typeof useTranslations<"platform">>;

const ACTIVATABLE_FEATURES = PLATFORM_FEATURE_VALUES;

export function createPlatformPlanSchema(t: PlatformTranslator) {
  return z.object({
    code: z
      .string()
      .trim()
      .min(1, t("plans.validation.codeRequired"))
      .refine(
        (value) => isValidPlatformPlanCode(value),
        t("plans.validation.codeInvalid", {
          min: PLATFORM_PLAN_CODE_MIN_LENGTH,
          max: PLATFORM_PLAN_CODE_MAX_LENGTH,
        }),
      ),
    name: z
      .string()
      .trim()
      .min(1, t("plans.validation.nameRequired"))
      .min(
        PLATFORM_PLAN_NAME_MIN_LENGTH,
        t("plans.validation.nameTooShort", { min: PLATFORM_PLAN_NAME_MIN_LENGTH }),
      )
      .max(
        PLATFORM_PLAN_NAME_MAX_LENGTH,
        t("plans.validation.nameTooLong", { max: PLATFORM_PLAN_NAME_MAX_LENGTH }),
      ),
    description: z
      .string()
      .trim()
      .max(
        PLATFORM_PLAN_DESCRIPTION_MAX_LENGTH,
        t("plans.validation.descriptionTooLong", {
          max: PLATFORM_PLAN_DESCRIPTION_MAX_LENGTH,
        }),
      ),
    maxEmployees: z
      .string()
      .refine(
        (value) => isValidOptionalLimitInput(value),
        t("plans.validation.limitInvalid"),
      ),
    maxStorageMb: z
      .string()
      .refine(
        (value) => isValidOptionalLimitInput(value),
        t("plans.validation.limitInvalid"),
      ),
    maxAdminSeats: z
      .string()
      .refine(
        (value) => isValidOptionalLimitInput(value),
        t("plans.validation.limitInvalid"),
      ),
    sortOrder: z
      .string()
      .refine(
        (value) => isValidSortOrderInput(value),
        t("plans.validation.sortOrderInvalid"),
      ),
    features: z
      .array(z.enum(ACTIVATABLE_FEATURES, { error: t("plans.validation.featuresInvalid") }))
      .refine(
        (values) => new Set(values).size === values.length,
        t("plans.validation.featuresInvalid"),
      ),
    isActive: z.boolean(),
    isPublic: z.boolean(),
    contactSales: z.boolean(),
  });
}

export type PlatformPlanSchemaValues = z.infer<ReturnType<typeof createPlatformPlanSchema>>;

export function createPlatformPriceSchema(t: PlatformTranslator) {
  return z.object({
    billingCycle: z.enum(PLATFORM_BILLING_CYCLE_VALUES, {
      error: t("plans.priceValidation.cycleInvalid"),
    }),
    currency: z
      .string()
      .trim()
      .refine(
        (value) => isValidPlatformCurrency(value),
        t("plans.priceValidation.currencyInvalid"),
      ),
    amount: z
      .string()
      .trim()
      .refine(
        (value) => isValidPriceAmountInput(value),
        t("plans.priceValidation.amountInvalid"),
      ),
    stripePriceId: z
      .string()
      .trim()
      .max(
        PLATFORM_STRIPE_PRICE_ID_MAX_LENGTH,
        t("plans.priceValidation.stripePriceIdTooLong", {
          max: PLATFORM_STRIPE_PRICE_ID_MAX_LENGTH,
        }),
      ),
    isActive: z.boolean(),
  });
}

export type PlatformPriceSchemaValues = z.infer<ReturnType<typeof createPlatformPriceSchema>>;

export function createPlatformAssignSchema(t: PlatformTranslator) {
  return z
    .object({
      planCode: z
        .string()
        .trim()
        .min(1, t("assign.validation.planRequired"))
        .max(40, t("assign.validation.planRequired")),
      status: z.enum(PLATFORM_SUBSCRIPTION_STATUS_VALUES, {
        error: t("assign.validation.statusInvalid"),
      }),
      billingCycle: z.enum(PLATFORM_ASSIGN_BILLING_CYCLE_VALUES, {
        error: t("assign.validation.cycleInvalid"),
      }),
      currentPeriodStart: z
        .string()
        .refine(
          (value) => value === "" || isValidDateOnlyInput(value),
          t("assign.validation.dateInvalid"),
        ),
      currentPeriodEnd: z
        .string()
        .refine(
          (value) => value === "" || isValidDateOnlyInput(value),
          t("assign.validation.dateInvalid"),
        ),
      trialEndsAt: z
        .string()
        .refine(
          (value) => value === "" || isValidDateOnlyInput(value),
          t("assign.validation.dateInvalid"),
        ),
      gracePeriodEndsAt: z
        .string()
        .refine(
          (value) => value === "" || isValidDateOnlyInput(value),
          t("assign.validation.dateInvalid"),
        ),
      cancelAtPeriodEnd: z.boolean(),
    })
    .superRefine((values, ctx) => {
      if (
        values.currentPeriodStart &&
        values.currentPeriodEnd &&
        isValidDateOnlyInput(values.currentPeriodStart) &&
        isValidDateOnlyInput(values.currentPeriodEnd) &&
        values.currentPeriodEnd < values.currentPeriodStart
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["currentPeriodEnd"],
          message: t("assign.validation.periodOrder"),
        });
      }
    });
}

export type PlatformAssignSchemaValues = z.infer<ReturnType<typeof createPlatformAssignSchema>>;
