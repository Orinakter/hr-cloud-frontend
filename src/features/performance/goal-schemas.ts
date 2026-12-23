import { z } from "zod";
import type { useTranslations } from "next-intl";
import {
  GOAL_DESCRIPTION_MAX_LENGTH,
  GOAL_PROGRESS_MAX,
  GOAL_PROGRESS_MIN,
  GOAL_STATUS_VALUES,
  GOAL_TITLE_MAX_LENGTH,
  GOAL_TITLE_MIN_LENGTH,
  isValidPerformanceDateOnly,
} from "./performance-config";

type PerformanceTranslator = ReturnType<typeof useTranslations<"performance">>;

export function isValidGoalProgressValue(value: string): boolean {
  if (!/^\d+$/.test(value)) {
    return false;
  }
  const progress = Number(value);
  return (
    Number.isInteger(progress) &&
    progress >= GOAL_PROGRESS_MIN &&
    progress <= GOAL_PROGRESS_MAX
  );
}

export function createGoalFormSchema(t: PerformanceTranslator) {
  return z.object({
    employeeId: z.string().trim().min(1, t("goalValidation.employeeRequired")),
    title: z
      .string()
      .trim()
      .min(1, t("goalValidation.titleRequired"))
      .min(
        GOAL_TITLE_MIN_LENGTH,
        t("goalValidation.titleTooShort", { min: GOAL_TITLE_MIN_LENGTH }),
      )
      .max(
        GOAL_TITLE_MAX_LENGTH,
        t("goalValidation.titleTooLong", { max: GOAL_TITLE_MAX_LENGTH }),
      ),
    description: z
      .string()
      .trim()
      .max(
        GOAL_DESCRIPTION_MAX_LENGTH,
        t("goalValidation.descriptionTooLong", { max: GOAL_DESCRIPTION_MAX_LENGTH }),
      ),
    dueDate: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || isValidPerformanceDateOnly(value),
        t("goalValidation.dueDateInvalid"),
      ),
    status: z.enum(GOAL_STATUS_VALUES),
    progress: z
      .string()
      .trim()
      .min(1, t("goalValidation.progressRequired"))
      .refine(
        isValidGoalProgressValue,
        t("goalValidation.progressInvalid", {
          min: GOAL_PROGRESS_MIN,
          max: GOAL_PROGRESS_MAX,
        }),
      ),
  });
}

export type GoalFormValues = z.infer<ReturnType<typeof createGoalFormSchema>>;

export function createGoalProgressSchema(t: PerformanceTranslator) {
  return z.object({
    progress: z
      .string()
      .trim()
      .min(1, t("goalValidation.progressRequired"))
      .refine(
        isValidGoalProgressValue,
        t("goalValidation.progressInvalid", {
          min: GOAL_PROGRESS_MIN,
          max: GOAL_PROGRESS_MAX,
        }),
      ),
  });
}

export type GoalProgressFormValues = z.infer<
  ReturnType<typeof createGoalProgressSchema>
>;
