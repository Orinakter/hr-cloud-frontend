import { z } from "zod";
import type { useTranslations } from "next-intl";
import { isValidDateValue, parseDateValue, toDateInputValue } from "@/lib/utils/format";

type AttendanceTranslator = ReturnType<typeof useTranslations<"attendance">>;

const DATE_INPUT_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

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
