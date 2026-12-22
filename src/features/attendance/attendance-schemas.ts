import { z } from "zod";
import type { useTranslations } from "next-intl";
import {
  diffInDays,
  isValidDateValue,
  parseDateValue,
  toDateInputValue,
} from "@/lib/utils/format";
import {
  ATTENDANCE_DATE_MODE_VALUES,
  ATTENDANCE_FILTER_STATUS_VALUES,
  ATTENDANCE_MAX_RANGE_DAYS,
  ATTENDANCE_STATUS_VALUES,
  isAttendanceNonWorkingStatus,
} from "./attendance-config";

type AttendanceTranslator = ReturnType<typeof useTranslations<"attendance">>;

const DATE_INPUT_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_INPUT_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function isStrictDateInput(value: string): boolean {
  if (!DATE_INPUT_PATTERN.test(value) || !isValidDateValue(value)) {
    return false;
  }
  return toDateInputValue(parseDateValue(value)) === value;
}

/** Validates the optional from/to date inputs and requires `from <= to` when both are set. */
export function createAttendanceFilterSchema(t: AttendanceTranslator) {
  const dateField = z
    .string()
    .trim()
    .refine(
      (value) => value === "" || isStrictDateInput(value),
      t("validation.invalidDate"),
    );

  return z
    .object({
      from: dateField,
      to: dateField,
    })
    .refine((values) => values.from === "" || values.to === "" || values.from <= values.to, {
      path: ["to"],
      message: t("validation.fromAfterTo"),
    });
}

export type AttendanceFilterValues = z.infer<ReturnType<typeof createAttendanceFilterSchema>>;

/** Validates the admin records filter form including date mode specific requirements. */
export function createAttendanceRecordFilterSchema(t: AttendanceTranslator) {
  const optionalDate = z
    .string()
    .trim()
    .refine(
      (value) => value === "" || isStrictDateInput(value),
      t("validation.invalidDate"),
    );

  return z
    .object({
      dateMode: z.enum(ATTENDANCE_DATE_MODE_VALUES),
      date: optionalDate,
      from: optionalDate,
      to: optionalDate,
      status: z.enum(ATTENDANCE_FILTER_STATUS_VALUES),
      departmentId: z.string().trim().max(100, t("validation.filterInvalid")),
      employeeId: z.string().trim().max(100, t("validation.filterInvalid")),
      sortOrder: z.enum(["asc", "desc"]),
    })
    .superRefine((values, ctx) => {
      if (values.dateMode === "date" && values.date === "") {
        ctx.addIssue({
          code: "custom",
          path: ["date"],
          message: t("validation.dateRequired"),
        });
      }
      if (
        values.dateMode === "range" &&
        values.from !== "" &&
        values.to !== "" &&
        values.from > values.to
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["to"],
          message: t("validation.fromAfterTo"),
        });
      }
    });
}

export type AttendanceRecordFilterValues = z.infer<
  ReturnType<typeof createAttendanceRecordFilterSchema>
>;

/** Validates the summary date range and department filter (max 366 days, start <= end). */
export function createAttendanceSummaryFilterSchema(t: AttendanceTranslator) {
  const requiredDate = z
    .string()
    .trim()
    .min(1, t("validation.dateRequired"))
    .refine(isStrictDateInput, t("validation.invalidDate"));

  return z
    .object({
      from: requiredDate,
      to: requiredDate,
      departmentId: z.string().trim().max(100, t("validation.filterInvalid")),
    })
    .superRefine((values, ctx) => {
      if (!isStrictDateInput(values.from) || !isStrictDateInput(values.to)) {
        return;
      }
      if (values.from > values.to) {
        ctx.addIssue({
          code: "custom",
          path: ["to"],
          message: t("validation.fromAfterTo"),
        });
        return;
      }
      if (diffInDays(values.from, values.to) > ATTENDANCE_MAX_RANGE_DAYS) {
        ctx.addIssue({
          code: "custom",
          path: ["to"],
          message: t("validation.rangeTooLong", { days: ATTENDANCE_MAX_RANGE_DAYS }),
        });
      }
    });
}

export type AttendanceSummaryFilterValues = z.infer<
  ReturnType<typeof createAttendanceSummaryFilterSchema>
>;

/** Validates the manual mark and edit attendance form. */
export function createAttendanceRecordFormSchema(t: AttendanceTranslator) {
  const timeField = z
    .string()
    .trim()
    .refine(
      (value) => value === "" || TIME_INPUT_PATTERN.test(value),
      t("validation.invalidTime"),
    );

  return z
    .object({
      employeeId: z
        .string()
        .trim()
        .min(1, t("validation.employeeRequired"))
        .max(100, t("validation.filterInvalid")),
      date: z
        .string()
        .trim()
        .min(1, t("validation.dateRequired"))
        .refine(isStrictDateInput, t("validation.invalidDate")),
      status: z.enum(ATTENDANCE_STATUS_VALUES),
      shiftId: z.string().trim().max(100, t("validation.filterInvalid")),
      checkInTime: timeField,
      checkOutTime: timeField,
      notes: z.string().trim().max(500, t("validation.notesTooLong")),
    })
    .superRefine((values, ctx) => {
      if (isAttendanceNonWorkingStatus(values.status)) {
        return;
      }
      if (values.checkOutTime !== "" && values.checkInTime === "") {
        ctx.addIssue({
          code: "custom",
          path: ["checkOutTime"],
          message: t("validation.checkOutRequiresCheckIn"),
        });
        return;
      }
      if (
        values.checkInTime !== "" &&
        values.checkOutTime !== "" &&
        values.checkOutTime < values.checkInTime
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["checkOutTime"],
          message: t("validation.checkOutBeforeCheckIn"),
        });
      }
    });
}

export type AttendanceRecordFormValues = z.infer<
  ReturnType<typeof createAttendanceRecordFormSchema>
>;
