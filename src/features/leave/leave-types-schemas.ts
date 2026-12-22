import { z } from "zod";
import type { useTranslations } from "next-intl";
import {
  LEAVE_TYPE_CODE_MAX_LENGTH,
  LEAVE_TYPE_CODE_MIN_LENGTH,
  LEAVE_TYPE_CODE_PATTERN,
  LEAVE_TYPE_DEFAULT_DAYS_MAX,
  LEAVE_TYPE_DEFAULT_DAYS_MIN,
  LEAVE_TYPE_DEFAULT_DAYS_PATTERN,
  LEAVE_TYPE_DESCRIPTION_MAX_LENGTH,
  LEAVE_TYPE_NAME_MAX_LENGTH,
} from "./leave-types-config";

type LeaveTypesTranslator = ReturnType<typeof useTranslations<"leaveTypes">>;

export function createLeaveTypeSchema(t: LeaveTypesTranslator) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, t("validation.nameRequired"))
      .min(2, t("validation.nameTooShort"))
      .max(LEAVE_TYPE_NAME_MAX_LENGTH, t("validation.nameTooLong")),
    code: z
      .string()
      .trim()
      .min(1, t("validation.codeRequired"))
      .min(LEAVE_TYPE_CODE_MIN_LENGTH, t("validation.codeTooShort"))
      .max(LEAVE_TYPE_CODE_MAX_LENGTH, t("validation.codeTooLong"))
      .regex(LEAVE_TYPE_CODE_PATTERN, t("validation.codeInvalid")),
    defaultAnnualDays: z
      .string()
      .trim()
      .min(1, t("validation.defaultDaysRequired"))
      .refine(
        (value) =>
          LEAVE_TYPE_DEFAULT_DAYS_PATTERN.test(value) &&
          Number(value) >= LEAVE_TYPE_DEFAULT_DAYS_MIN &&
          Number(value) <= LEAVE_TYPE_DEFAULT_DAYS_MAX,
        t("validation.defaultDaysInvalid", {
          min: LEAVE_TYPE_DEFAULT_DAYS_MIN,
          max: LEAVE_TYPE_DEFAULT_DAYS_MAX,
        }),
      ),
    description: z
      .string()
      .trim()
      .max(LEAVE_TYPE_DESCRIPTION_MAX_LENGTH, t("validation.descriptionTooLong")),
    isPaid: z.boolean(),
    requiresApproval: z.boolean(),
    isActive: z.boolean(),
  });
}

export type LeaveTypeFormValues = z.infer<ReturnType<typeof createLeaveTypeSchema>>;
