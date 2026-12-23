import { z } from "zod";
import type { useTranslations } from "next-intl";
import {
  FEEDBACK_CONTENT_MAX_LENGTH,
  FEEDBACK_TYPE_VALUES,
} from "./performance-config";

type PerformanceTranslator = ReturnType<typeof useTranslations<"performance">>;

export function createFeedbackFormSchema(t: PerformanceTranslator) {
  return z.object({
    employeeId: z.string().trim().min(1, t("feedbackValidation.employeeRequired")),
    reviewId: z
      .string()
      .trim()
      .max(100, t("feedbackValidation.reviewInvalid")),
    type: z.enum(FEEDBACK_TYPE_VALUES),
    content: z
      .string()
      .trim()
      .min(1, t("feedbackValidation.contentRequired"))
      .max(
        FEEDBACK_CONTENT_MAX_LENGTH,
        t("feedbackValidation.contentTooLong", { max: FEEDBACK_CONTENT_MAX_LENGTH }),
      ),
  });
}

export type FeedbackFormValues = z.infer<ReturnType<typeof createFeedbackFormSchema>>;
