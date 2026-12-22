import { z } from "zod";
import type { useTranslations } from "next-intl";
import {
  HOLIDAY_DESCRIPTION_MAX_LENGTH,
  HOLIDAY_NAME_MAX_LENGTH,
  HOLIDAY_YEAR_MAX,
  HOLIDAY_YEAR_MIN,
} from "./holiday-config";
import { isStrictDateOnly } from "./holiday-utils";

type HolidaysTranslator = ReturnType<typeof useTranslations<"holidays">>;

/** Validates the optional holiday list year and date range filters. */
export function createHolidayFilterSchema(t: HolidaysTranslator) {
  const yearMessage = t("validation.yearInvalid", {
    min: HOLIDAY_YEAR_MIN,
    max: HOLIDAY_YEAR_MAX,
  });
  const dateField = z
    .string()
    .trim()
    .refine((value) => value === "" || isStrictDateOnly(value), t("validation.dateInvalid"));

  return z
    .object({
      year: z
        .string()
        .trim()
        .refine((value) => {
          if (value === "") {
            return true;
          }
          if (!/^\d{4}$/.test(value)) {
            return false;
          }
          const year = Number(value);
          return year >= HOLIDAY_YEAR_MIN && year <= HOLIDAY_YEAR_MAX;
        }, yearMessage),
      from: dateField,
      to: dateField,
    })
    .refine((values) => values.from === "" || values.to === "" || values.from <= values.to, {
      path: ["to"],
      message: t("validation.fromAfterTo"),
    });
}

export type HolidayFilterFormValues = z.infer<ReturnType<typeof createHolidayFilterSchema>>;

/** Validates the create/edit holiday form. */
export function createHolidaySchema(t: HolidaysTranslator) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, t("validation.nameRequired"))
      .min(2, t("validation.nameTooShort"))
      .max(HOLIDAY_NAME_MAX_LENGTH, t("validation.nameTooLong")),
    date: z
      .string()
      .trim()
      .min(1, t("validation.dateRequired"))
      .refine(isStrictDateOnly, t("validation.dateInvalid")),
    description: z
      .string()
      .trim()
      .max(HOLIDAY_DESCRIPTION_MAX_LENGTH, t("validation.descriptionTooLong")),
    isOptional: z.boolean(),
  });
}

export type HolidayFormValues = z.infer<ReturnType<typeof createHolidaySchema>>;
