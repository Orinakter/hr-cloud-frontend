import { z } from "zod";
import type { useTranslations } from "next-intl";
import { parseDateValue } from "@/lib/utils/format";
import {
  LEAVE_MAX_RANGE_DAYS,
  LEAVE_REASON_MAX_LENGTH,
  LEAVE_REVIEW_NOTE_MAX_LENGTH,
} from "./leave-config";

type LeaveTranslator = ReturnType<typeof useTranslations<"leave">>;

export function createApplyLeaveSchema(t: LeaveTranslator) {
  return z
    .object({
      leaveTypeId: z.string().trim().min(1, t("apply.validation.leaveTypeRequired")),
      startDate: z.string().trim().min(1, t("apply.validation.startDateRequired")),
      endDate: z.string().trim().min(1, t("apply.validation.endDateRequired")),
      reason: z
        .string()
        .trim()
        .max(
          LEAVE_REASON_MAX_LENGTH,
          t("apply.validation.reasonTooLong", { max: LEAVE_REASON_MAX_LENGTH }),
        ),
    })
    .superRefine((value, ctx) => {
      if (!value.startDate || !value.endDate) {
        return;
      }
      const start = parseDateValue(value.startDate);
      const end = parseDateValue(value.endDate);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return;
      }
      if (end.getTime() < start.getTime()) {
        ctx.addIssue({
          code: "custom",
          path: ["endDate"],
          message: t("apply.validation.endBeforeStart"),
        });
        return;
      }
      if (start.getFullYear() !== end.getFullYear()) {
        ctx.addIssue({
          code: "custom",
          path: ["endDate"],
          message: t("apply.validation.multiYear"),
        });
        return;
      }
      const spanDays = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
      if (spanDays > LEAVE_MAX_RANGE_DAYS) {
        ctx.addIssue({
          code: "custom",
          path: ["endDate"],
          message: t("apply.validation.rangeTooLong", { max: LEAVE_MAX_RANGE_DAYS }),
        });
      }
    });
}

export type ApplyLeaveFormValues = z.infer<ReturnType<typeof createApplyLeaveSchema>>;

export function createReviewLeaveSchema(t: LeaveTranslator) {
  return z.object({
    note: z
      .string()
      .trim()
      .max(
        LEAVE_REVIEW_NOTE_MAX_LENGTH,
        t("detail.review.noteTooLong", { max: LEAVE_REVIEW_NOTE_MAX_LENGTH }),
      ),
  });
}

export type ReviewLeaveFormValues = z.infer<ReturnType<typeof createReviewLeaveSchema>>;
