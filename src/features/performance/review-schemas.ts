import { z } from "zod";
import type { useTranslations } from "next-intl";
import {
  REVIEW_CYCLE_NAME_MAX_LENGTH,
  REVIEW_CYCLE_NAME_MIN_LENGTH,
  REVIEW_RATING_MAX,
  REVIEW_RATING_MIN,
  REVIEW_TEXT_MAX_LENGTH,
} from "./performance-config";
import { isValidReviewDateOnly } from "./review-utils";

type PerformanceTranslator = ReturnType<typeof useTranslations<"performance">>;

function isValidRating(value: string): boolean {
  if (!/^\d+$/.test(value)) {
    return false;
  }
  const rating = Number(value);
  return rating >= REVIEW_RATING_MIN && rating <= REVIEW_RATING_MAX;
}

export function createReviewFormSchema(t: PerformanceTranslator) {
  return z
    .object({
      employeeId: z.string().trim().min(1, t("reviewValidation.employeeRequired")),
      cycleName: z
        .string()
        .trim()
        .min(1, t("reviewValidation.cycleNameRequired"))
        .min(
          REVIEW_CYCLE_NAME_MIN_LENGTH,
          t("reviewValidation.cycleNameTooShort", { min: REVIEW_CYCLE_NAME_MIN_LENGTH }),
        )
        .max(
          REVIEW_CYCLE_NAME_MAX_LENGTH,
          t("reviewValidation.cycleNameTooLong", { max: REVIEW_CYCLE_NAME_MAX_LENGTH }),
        ),
      periodStart: z
        .string()
        .trim()
        .min(1, t("reviewValidation.periodStartRequired"))
        .refine(isValidReviewDateOnly, t("reviewValidation.periodStartInvalid")),
      periodEnd: z
        .string()
        .trim()
        .min(1, t("reviewValidation.periodEndRequired"))
        .refine(isValidReviewDateOnly, t("reviewValidation.periodEndInvalid")),
      overallRating: z
        .string()
        .trim()
        .refine(
          (value) => value === "" || isValidRating(value),
          t("reviewValidation.ratingInvalid", {
            min: REVIEW_RATING_MIN,
            max: REVIEW_RATING_MAX,
          }),
        ),
      strengths: z
        .string()
        .trim()
        .max(
          REVIEW_TEXT_MAX_LENGTH,
          t("reviewValidation.strengthsTooLong", { max: REVIEW_TEXT_MAX_LENGTH }),
        ),
      areasForImprovement: z
        .string()
        .trim()
        .max(
          REVIEW_TEXT_MAX_LENGTH,
          t("reviewValidation.areasImprovementTooLong", {
            max: REVIEW_TEXT_MAX_LENGTH,
          }),
        ),
      comments: z
        .string()
        .trim()
        .max(
          REVIEW_TEXT_MAX_LENGTH,
          t("reviewValidation.commentsTooLong", { max: REVIEW_TEXT_MAX_LENGTH }),
        ),
    })
    .superRefine((values, ctx) => {
      if (
        isValidReviewDateOnly(values.periodStart) &&
        isValidReviewDateOnly(values.periodEnd) &&
        values.periodEnd < values.periodStart
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["periodEnd"],
          message: t("reviewValidation.periodEndBeforeStart"),
        });
      }
    });
}

export type ReviewFormValues = z.infer<ReturnType<typeof createReviewFormSchema>>;
