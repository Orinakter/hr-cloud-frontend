import { z } from "zod";
import type { useTranslations } from "next-intl";
import {
  PAYROLL_YEAR_PATTERN,
  isValidPayrollYear,
} from "../payroll-config";

type PayrollTranslator = ReturnType<typeof useTranslations<"payroll">>;

function isValidPayrollMonth(value: string): boolean {
  if (!/^\d{1,2}$/.test(value)) {
    return false;
  }
  const month = Number(value);
  return Number.isInteger(month) && month >= 1 && month <= 12;
}

export function createPayrollRunSchema(t: PayrollTranslator) {
  return z.object({
    month: z
      .string()
      .trim()
      .min(1, t("validation.monthRequired"))
      .refine(isValidPayrollMonth, t("validation.monthInvalid")),
    year: z
      .string()
      .trim()
      .min(1, t("validation.yearRequired"))
      .refine(
        (value) => PAYROLL_YEAR_PATTERN.test(value) && isValidPayrollYear(value),
        t("validation.yearInvalid"),
      ),
  });
}

export type PayrollRunFormValues = z.infer<
  ReturnType<typeof createPayrollRunSchema>
>;
