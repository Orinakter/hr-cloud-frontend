import type { DateRange } from "@/features/dashboard/dashboard-utils";
import { addDaysInputValue, toDateInputValue } from "@/lib/utils/format";
import type {
  FeedbackType,
  GoalStatus,
  HiringStage,
  ReviewStatus,
} from "@/types/api";

export const ANALYTICS_PRESET_KEYS = [
  "last30",
  "last90",
  "last6m",
  "last12m",
  "ytd",
] as const;

export type AnalyticsPresetKey = (typeof ANALYTICS_PRESET_KEYS)[number];

export const DEFAULT_ANALYTICS_PRESET: AnalyticsPresetKey = "last90";

export const ANALYTICS_PRESET_LABEL_KEYS = {
  last30: "range.presets.last30",
  last90: "range.presets.last90",
  last6m: "range.presets.last6m",
  last12m: "range.presets.last12m",
  ytd: "range.presets.ytd",
} as const satisfies Record<AnalyticsPresetKey, string>;

export const ANALYTICS_RANGE_ERROR_KEYS = {
  invalid: "range.errors.invalid",
  order: "range.errors.order",
  tooLong: "range.errors.tooLong",
} as const;

/** Resolves a preset into an inclusive reporting range capped at 366 days. */
export function resolveAnalyticsPreset(
  preset: AnalyticsPresetKey,
  now: Date = new Date(),
): DateRange {
  const today = toDateInputValue(now);
  switch (preset) {
    case "last30":
      return { from: addDaysInputValue(today, -29), to: today };
    case "last90":
      return { from: addDaysInputValue(today, -89), to: today };
    case "last6m": {
      const fromDate = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      return { from: toDateInputValue(fromDate), to: today };
    }
    case "last12m": {
      const fromDate = new Date(now.getFullYear(), now.getMonth() - 11, 1);
      return { from: toDateInputValue(fromDate), to: today };
    }
    case "ytd": {
      const fromDate = new Date(now.getFullYear(), 0, 1);
      return { from: toDateInputValue(fromDate), to: today };
    }
  }
}

export function defaultAnalyticsRange(now: Date = new Date()): DateRange {
  return resolveAnalyticsPreset(DEFAULT_ANALYTICS_PRESET, now);
}

export const RECRUITMENT_STAGE_ORDER = [
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
] as const satisfies readonly HiringStage[];

export const RECRUITMENT_STAGE_KEYS = {
  APPLIED: "stages.applied",
  SCREENING: "stages.screening",
  INTERVIEW: "stages.interview",
  OFFER: "stages.offer",
  HIRED: "stages.hired",
  REJECTED: "stages.rejected",
} as const satisfies Record<HiringStage, string>;

export const REVIEW_STATUS_ORDER = [
  "DRAFT",
  "SUBMITTED",
  "COMPLETED",
] as const satisfies readonly ReviewStatus[];

export const REVIEW_STATUS_KEYS = {
  DRAFT: "statuses.draft",
  SUBMITTED: "statuses.submitted",
  COMPLETED: "statuses.completed",
} as const satisfies Record<ReviewStatus, string>;

export const GOAL_STATUS_ORDER = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
] as const satisfies readonly GoalStatus[];

export const GOAL_STATUS_KEYS = {
  NOT_STARTED: "goalStatuses.notStarted",
  IN_PROGRESS: "goalStatuses.inProgress",
  COMPLETED: "goalStatuses.completed",
  CANCELLED: "goalStatuses.cancelled",
} as const satisfies Record<GoalStatus, string>;

export const FEEDBACK_TYPE_ORDER = [
  "PRAISE",
  "CONSTRUCTIVE",
  "GENERAL",
] as const satisfies readonly FeedbackType[];

export const FEEDBACK_TYPE_KEYS = {
  PRAISE: "feedbackTypes.praise",
  CONSTRUCTIVE: "feedbackTypes.constructive",
  GENERAL: "feedbackTypes.general",
} as const satisfies Record<FeedbackType, string>;
