import { z } from "zod";
import type { useTranslations } from "next-intl";
import {
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  GENDERS,
  HISTORY_EVENT_TYPES,
} from "./employee-config";

type EmployeesTranslator = ReturnType<typeof useTranslations<"employees">>;

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Validates a real calendar date in strict `YYYY-MM-DD` format. */
export function isDateOnlyString(value: string): boolean {
  const match = DATE_ONLY_PATTERN.exec(value);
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

function textField(t: EmployeesTranslator, labelKey: string, max: number) {
  return z
    .string()
    .trim()
    .max(max, t("validation.textTooLong", { field: t(labelKey), max }));
}

function optionalDateField(t: EmployeesTranslator, labelKey: string) {
  return z
    .string()
    .trim()
    .refine(
      (value) => value === "" || isDateOnlyString(value),
      t("validation.dateInvalid", { field: t(labelKey) }),
    );
}

export function createEmployeeSchema(t: EmployeesTranslator) {
  const codeMax = 40;
  const nameMax = 80;

  return z
    .object({
      employeeCode: z
        .string()
        .trim()
        .min(1, t("validation.employeeCodeRequired"))
        .max(codeMax, t("validation.employeeCodeTooLong")),
      firstName: z
        .string()
        .trim()
        .min(1, t("validation.firstNameRequired"))
        .max(nameMax, t("validation.firstNameTooLong")),
      lastName: z
        .string()
        .trim()
        .min(1, t("validation.lastNameRequired"))
        .max(nameMax, t("validation.lastNameTooLong")),
      email: z
        .string()
        .trim()
        .max(255, t("validation.emailTooLong"))
        .refine(
          (value) => value === "" || z.email().safeParse(value).success,
          t("validation.emailInvalid"),
        ),
      phone: textField(t, "fields.phone", 30),
      dateOfBirth: optionalDateField(t, "fields.dateOfBirth"),
      gender: z.union([z.literal(""), z.enum(GENDERS)]),
      dateOfJoining: z
        .string()
        .trim()
        .min(1, t("validation.dateRequired", { field: t("fields.dateOfJoining") }))
        .refine(
          (value) => isDateOnlyString(value),
          t("validation.dateInvalid", { field: t("fields.dateOfJoining") }),
        ),
      dateOfLeaving: optionalDateField(t, "fields.dateOfLeaving"),
      employmentStatus: z.enum(EMPLOYMENT_STATUSES),
      employmentType: z.enum(EMPLOYMENT_TYPES),
      departmentId: z.string().trim().max(100, t("validation.selectInvalid")),
      designationId: z.string().trim().max(100, t("validation.selectInvalid")),
      managerId: z.string().trim().max(100, t("validation.selectInvalid")),
      shiftId: z.string().trim().max(100, t("validation.selectInvalid")),
      userId: z.string().trim().max(100, t("validation.selectInvalid")),
      address: textField(t, "fields.address", 255),
      city: textField(t, "fields.city", 100),
      state: textField(t, "fields.state", 100),
      country: textField(t, "fields.country", 100),
      postalCode: textField(t, "fields.postalCode", 20),
      emergencyContactName: textField(t, "fields.emergencyContactName", 120),
      emergencyContactPhone: textField(t, "fields.emergencyContactPhone", 30),
      effectiveDate: z
        .string()
        .trim()
        .refine(
          (value) => value === "" || isDateOnlyString(value),
          t("validation.effectiveDateInvalid"),
        ),
    })
    .superRefine((value, ctx) => {
      if (!isDateOnlyString(value.dateOfJoining)) {
        return;
      }
      if (
        value.dateOfLeaving !== "" &&
        isDateOnlyString(value.dateOfLeaving) &&
        value.dateOfLeaving < value.dateOfJoining
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["dateOfLeaving"],
          message: t("validation.dateOfLeavingOrder"),
        });
      }
      if (
        value.dateOfBirth !== "" &&
        isDateOnlyString(value.dateOfBirth) &&
        value.dateOfBirth > value.dateOfJoining
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["dateOfBirth"],
          message: t("validation.dateOfBirthOrder"),
        });
      }
    });
}

export type EmployeeFormValues = z.infer<ReturnType<typeof createEmployeeSchema>>;

export function createHistorySchema(t: EmployeesTranslator) {
  return z.object({
    eventType: z.enum(HISTORY_EVENT_TYPES),
    title: z
      .string()
      .trim()
      .min(1, t("validation.historyTitleRequired"))
      .min(2, t("validation.historyTitleTooShort"))
      .max(120, t("validation.historyTitleTooLong")),
    effectiveDate: z
      .string()
      .trim()
      .min(1, t("validation.dateRequired", { field: t("fields.effectiveDate") }))
      .refine(
        (value) => isDateOnlyString(value),
        t("validation.dateInvalid", { field: t("fields.effectiveDate") }),
      ),
    description: z.string().trim().max(1000, t("validation.descriptionTooLong")),
  });
}

export type HistoryFormValues = z.infer<ReturnType<typeof createHistorySchema>>;
