import { z } from "zod";
import type { useTranslations } from "next-intl";
import { parseAmountToCents } from "@/lib/utils/format";
import {
  EMPLOYEE_SALARY_MAX_AMOUNT,
  EMPLOYEE_SALARY_MAX_CENTS,
  EMPLOYEE_SALARY_MIN_AMOUNT,
  EMPLOYEE_SALARY_MIN_CENTS,
  SALARY_COMPONENT_FIXED_MAX_AMOUNT,
  SALARY_COMPONENT_FIXED_MAX_CENTS,
  SALARY_COMPONENT_FIXED_MIN_AMOUNT,
  SALARY_COMPONENT_FIXED_MIN_CENTS,
  SALARY_COMPONENT_NAME_MAX_LENGTH,
  SALARY_COMPONENT_NAME_MIN_LENGTH,
  SALARY_COMPONENT_PERCENTAGE_MAX,
  SALARY_COMPONENT_PERCENTAGE_MIN,
  SALARY_COMPONENT_PERCENTAGE_PATTERN,
  SALARY_CURRENCY_PATTERN,
  SALARY_DATE_ONLY_PATTERN,
} from "./payroll-config";
import { isValidDateOnly } from "./payroll-utils";

type PayrollTranslator = ReturnType<typeof useTranslations<"payroll">>;

export function createSalaryComponentSchema(t: PayrollTranslator) {
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(1, t("validation.nameRequired"))
        .min(
          SALARY_COMPONENT_NAME_MIN_LENGTH,
          t("validation.nameTooShort", {
            min: SALARY_COMPONENT_NAME_MIN_LENGTH,
          }),
        )
        .max(
          SALARY_COMPONENT_NAME_MAX_LENGTH,
          t("validation.nameTooLong", {
            max: SALARY_COMPONENT_NAME_MAX_LENGTH,
          }),
        ),
      type: z.enum(["EARNING", "DEDUCTION"], {
        error: t("validation.typeRequired"),
      }),
      calculationType: z.enum(["FIXED", "PERCENTAGE"], {
        error: t("validation.calculationTypeRequired"),
      }),
      fixedAmount: z.string(),
      percentage: z.string(),
      isActive: z.boolean(),
    })
    .superRefine((values, ctx) => {
      if (values.calculationType === "FIXED") {
        const trimmed = values.fixedAmount.trim();
        if (!trimmed) {
          ctx.addIssue({
            code: "custom",
            path: ["fixedAmount"],
            message: t("validation.fixedAmountRequired"),
          });
          return;
        }
        const cents = parseAmountToCents(trimmed);
        if (
          cents === null ||
          cents < SALARY_COMPONENT_FIXED_MIN_CENTS ||
          cents > SALARY_COMPONENT_FIXED_MAX_CENTS
        ) {
          ctx.addIssue({
            code: "custom",
            path: ["fixedAmount"],
            message: t("validation.fixedAmountInvalid", {
              min: SALARY_COMPONENT_FIXED_MIN_AMOUNT,
              max: SALARY_COMPONENT_FIXED_MAX_AMOUNT,
            }),
          });
        }
      } else {
        const trimmed = values.percentage.trim();
        if (!trimmed) {
          ctx.addIssue({
            code: "custom",
            path: ["percentage"],
            message: t("validation.percentageRequired"),
          });
          return;
        }
        const percentage = Number(trimmed);
        if (
          !SALARY_COMPONENT_PERCENTAGE_PATTERN.test(trimmed) ||
          !Number.isFinite(percentage) ||
          percentage < SALARY_COMPONENT_PERCENTAGE_MIN ||
          percentage > SALARY_COMPONENT_PERCENTAGE_MAX
        ) {
          ctx.addIssue({
            code: "custom",
            path: ["percentage"],
            message: t("validation.percentageInvalid", {
              min: SALARY_COMPONENT_PERCENTAGE_MIN,
              max: SALARY_COMPONENT_PERCENTAGE_MAX,
            }),
          });
        }
      }
    });
}

export type SalaryComponentFormValues = z.infer<
  ReturnType<typeof createSalaryComponentSchema>
>;

export function createEmployeeSalarySchema(t: PayrollTranslator) {
  return z.object({
    employeeId: z.string().trim().min(1, t("validation.employeeRequired")),
    baseSalary: z
      .string()
      .trim()
      .min(1, t("validation.baseSalaryRequired"))
      .refine(
        (value) => {
          const cents = parseAmountToCents(value);
          return (
            cents !== null &&
            cents >= EMPLOYEE_SALARY_MIN_CENTS &&
            cents <= EMPLOYEE_SALARY_MAX_CENTS
          );
        },
        t("validation.baseSalaryInvalid", {
          min: EMPLOYEE_SALARY_MIN_AMOUNT,
          max: EMPLOYEE_SALARY_MAX_AMOUNT,
        }),
      ),
    currency: z
      .string()
      .trim()
      .min(1, t("validation.currencyRequired"))
      .transform((value) => value.toUpperCase())
      .refine(
        (value) => SALARY_CURRENCY_PATTERN.test(value),
        t("validation.currencyInvalid"),
      ),
    effectiveFrom: z
      .string()
      .trim()
      .min(1, t("validation.effectiveFromRequired"))
      .refine(
        (value) => SALARY_DATE_ONLY_PATTERN.test(value) && isValidDateOnly(value),
        t("validation.effectiveFromInvalid"),
      ),
    isActive: z.boolean(),
  });
}

export type EmployeeSalaryFormValues = z.infer<
  ReturnType<typeof createEmployeeSalarySchema>
>;
