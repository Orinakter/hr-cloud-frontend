import { z } from "zod";
import type { useTranslations } from "next-intl";
import {
  LEAVE_BALANCE_ALLOCATED_DAYS_MAX,
  LEAVE_BALANCE_ALLOCATED_DAYS_MIN,
  LEAVE_BALANCE_ALLOCATED_DAYS_PATTERN,
  LEAVE_BALANCE_YEAR_MAX,
  LEAVE_BALANCE_YEAR_MIN,
  isValidLeaveBalanceYear,
} from "./leave-balances-config";

type LeaveBalancesTranslator = ReturnType<typeof useTranslations<"leaveBalances">>;

export function createLeaveBalanceSchema(t: LeaveBalancesTranslator) {
  return z.object({
    employeeId: z.string().trim().min(1, t("validation.employeeRequired")),
    leaveTypeId: z.string().trim().min(1, t("validation.leaveTypeRequired")),
    year: z
      .string()
      .trim()
      .min(1, t("validation.yearRequired"))
      .refine(
        (value) => isValidLeaveBalanceYear(value),
        t("validation.yearInvalid", {
          min: LEAVE_BALANCE_YEAR_MIN,
          max: LEAVE_BALANCE_YEAR_MAX,
        }),
      ),
    allocatedDays: z
      .string()
      .trim()
      .min(1, t("validation.allocatedDaysRequired"))
      .refine(
        (value) =>
          LEAVE_BALANCE_ALLOCATED_DAYS_PATTERN.test(value) &&
          Number(value) >= LEAVE_BALANCE_ALLOCATED_DAYS_MIN &&
          Number(value) <= LEAVE_BALANCE_ALLOCATED_DAYS_MAX,
        t("validation.allocatedDaysInvalid", {
          min: LEAVE_BALANCE_ALLOCATED_DAYS_MIN,
          max: LEAVE_BALANCE_ALLOCATED_DAYS_MAX,
        }),
      ),
  });
}

export type LeaveBalanceFormValues = z.infer<ReturnType<typeof createLeaveBalanceSchema>>;

export function createInitializeBalancesSchema(t: LeaveBalancesTranslator) {
  return z.object({
    year: z
      .string()
      .trim()
      .min(1, t("validation.yearRequired"))
      .refine(
        (value) => isValidLeaveBalanceYear(value),
        t("validation.yearInvalid", {
          min: LEAVE_BALANCE_YEAR_MIN,
          max: LEAVE_BALANCE_YEAR_MAX,
        }),
      ),
  });
}

export type InitializeBalancesFormValues = z.infer<
  ReturnType<typeof createInitializeBalancesSchema>
>;
