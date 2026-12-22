import { z } from "zod";
import type { useTranslations } from "next-intl";
import {
  SHIFT_BREAK_MAX_MINUTES,
  SHIFT_GRACE_MAX_MINUTES,
  SHIFT_WORKING_DAY_VALUES,
  TIME_OF_DAY_PATTERN,
} from "./shift-config";

type ShiftsTranslator = ReturnType<typeof useTranslations<"shifts">>;

const WHOLE_NUMBER_PATTERN = /^\d+$/;

function minutesField(t: ShiftsTranslator, max: number, messageKey: string) {
  const message = t(messageKey, { min: 0, max });
  return z
    .string()
    .trim()
    .refine(
      (value) =>
        WHOLE_NUMBER_PATTERN.test(value) && Number(value) >= 0 && Number(value) <= max,
      message,
    );
}

export function createShiftSchema(t: ShiftsTranslator) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, t("validation.nameRequired"))
      .min(2, t("validation.nameTooShort"))
      .max(100, t("validation.nameTooLong")),
    startTime: z
      .string()
      .trim()
      .min(1, t("validation.startTimeRequired"))
      .refine((value) => TIME_OF_DAY_PATTERN.test(value), t("validation.startTimeInvalid")),
    endTime: z
      .string()
      .trim()
      .min(1, t("validation.endTimeRequired"))
      .refine((value) => TIME_OF_DAY_PATTERN.test(value), t("validation.endTimeInvalid")),
    breakMinutes: minutesField(t, SHIFT_BREAK_MAX_MINUTES, "validation.breakMinutesInvalid"),
    graceMinutes: minutesField(t, SHIFT_GRACE_MAX_MINUTES, "validation.graceMinutesInvalid"),
    workingDays: z
      .array(
        z
          .number()
          .int()
          .refine((day) => SHIFT_WORKING_DAY_VALUES.includes(day)),
      )
      .min(1, t("validation.workingDaysRequired")),
    isActive: z.boolean(),
  });
}

export type ShiftFormValues = z.infer<ReturnType<typeof createShiftSchema>>;
