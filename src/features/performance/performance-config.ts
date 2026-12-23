import type { FeedbackListQuery, GoalListQuery, ReviewListQuery } from "@/lib/api/performance";
import type {
  FeedbackType,
  GoalStatus,
  ReviewStatus,
  SortOrder,
} from "@/types/api";

export const PERFORMANCE_PAGE_SIZE = 10;
export const PERFORMANCE_LOOKUP_PAGE_SIZE = 100;
export const PERFORMANCE_ALL_YEARS = "all";
export const PERFORMANCE_YEAR_PATTERN = /^\d{4}$/;
export const PERFORMANCE_DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const REVIEW_STATUS_VALUES = [
  "DRAFT",
  "SUBMITTED",
  "COMPLETED",
] as const satisfies readonly ReviewStatus[];

export const REVIEW_STATUS_FILTER_VALUES = ["all", ...REVIEW_STATUS_VALUES] as const;
export type ReviewStatusFilter = (typeof REVIEW_STATUS_FILTER_VALUES)[number];

/** Own reviews intentionally exclude drafts, so the filter omits DRAFT. */
export const MY_REVIEW_STATUS_FILTER_VALUES = [
  "all",
  "SUBMITTED",
  "COMPLETED",
] as const satisfies readonly ("all" | "SUBMITTED" | "COMPLETED")[];

export const REVIEW_SORT_BY_VALUES = [
  "createdAt",
  "cycleName",
  "periodEnd",
  "overallRating",
  "status",
] as const satisfies readonly NonNullable<ReviewListQuery["sortBy"]>[];

export type ReviewSortBy = (typeof REVIEW_SORT_BY_VALUES)[number];

export const REVIEW_CYCLE_NAME_MIN_LENGTH = 2;
export const REVIEW_CYCLE_NAME_MAX_LENGTH = 150;
export const REVIEW_TEXT_MAX_LENGTH = 5000;
export const REVIEW_RATING_MIN = 1;
export const REVIEW_RATING_MAX = 5;

export const REVIEW_STATUS_KEYS: Record<ReviewStatus, string> = {
  DRAFT: "statuses.draft",
  SUBMITTED: "statuses.submitted",
  COMPLETED: "statuses.completed",
};

export const REVIEW_STATUS_BADGE: Record<
  ReviewStatus,
  "muted" | "warning" | "success"
> = {
  DRAFT: "muted",
  SUBMITTED: "warning",
  COMPLETED: "success",
};

export const REVIEW_SORT_KEYS: Record<ReviewSortBy, string> = {
  createdAt: "reviews.sort.createdAt",
  cycleName: "reviews.sort.cycleName",
  periodEnd: "reviews.sort.periodEnd",
  overallRating: "reviews.sort.overallRating",
  status: "reviews.sort.status",
};

export function isReviewStatus(value: string): value is ReviewStatus {
  return (REVIEW_STATUS_VALUES as readonly string[]).includes(value);
}

export function isReviewStatusFilter(value: string): value is ReviewStatusFilter {
  return (REVIEW_STATUS_FILTER_VALUES as readonly string[]).includes(value);
}

export function isMyReviewStatusFilter(
  value: string,
): value is (typeof MY_REVIEW_STATUS_FILTER_VALUES)[number] {
  return (MY_REVIEW_STATUS_FILTER_VALUES as readonly string[]).includes(value);
}

export function isReviewSortBy(value: string): value is ReviewSortBy {
  return (REVIEW_SORT_BY_VALUES as readonly string[]).includes(value);
}

export function isSortOrder(value: string): value is SortOrder {
  return value === "asc" || value === "desc";
}

export function isPerformanceYear(value: string): boolean {
  return value === PERFORMANCE_ALL_YEARS || PERFORMANCE_YEAR_PATTERN.test(value);
}

export function getPerformanceYears(reference: Date = new Date()): number[] {
  const currentYear = reference.getFullYear();
  const years: number[] = [];
  for (let year = currentYear + 1; year >= currentYear - 4; year -= 1) {
    years.push(year);
  }
  return years;
}

export const REVIEW_EMPLOYEE_OPTIONS_QUERY = {
  page: 1,
  limit: PERFORMANCE_LOOKUP_PAGE_SIZE,
  sortBy: "firstName",
  sortOrder: "asc",
} as const;

export const REVIEW_DEPARTMENT_OPTIONS_QUERY = {
  page: 1,
  limit: PERFORMANCE_LOOKUP_PAGE_SIZE,
  sortBy: "name",
  sortOrder: "asc",
} as const;

export const GOAL_STATUS_VALUES = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
] as const satisfies readonly GoalStatus[];

export const GOAL_STATUS_FILTER_VALUES = ["all", ...GOAL_STATUS_VALUES] as const;
export type GoalStatusFilter = (typeof GOAL_STATUS_FILTER_VALUES)[number];

export const GOAL_SORT_BY_VALUES = [
  "createdAt",
  "dueDate",
  "title",
  "progress",
  "status",
] as const satisfies readonly NonNullable<GoalListQuery["sortBy"]>[];
export type GoalSortBy = (typeof GOAL_SORT_BY_VALUES)[number];

export const GOAL_TITLE_MIN_LENGTH = 2;
export const GOAL_TITLE_MAX_LENGTH = 200;
export const GOAL_DESCRIPTION_MAX_LENGTH = 3000;
export const GOAL_PROGRESS_MIN = 0;
export const GOAL_PROGRESS_MAX = 100;

export const GOAL_STATUS_KEYS: Record<GoalStatus, string> = {
  NOT_STARTED: "goalStatuses.notStarted",
  IN_PROGRESS: "goalStatuses.inProgress",
  COMPLETED: "goalStatuses.completed",
  CANCELLED: "goalStatuses.cancelled",
};

export const GOAL_STATUS_BADGE: Record<
  GoalStatus,
  "muted" | "info" | "success" | "danger"
> = {
  NOT_STARTED: "muted",
  IN_PROGRESS: "info",
  COMPLETED: "success",
  CANCELLED: "danger",
};

export const GOAL_SORT_KEYS: Record<GoalSortBy, string> = {
  createdAt: "goals.sort.createdAt",
  dueDate: "goals.sort.dueDate",
  title: "goals.sort.title",
  progress: "goals.sort.progress",
  status: "goals.sort.status",
};

export const FEEDBACK_TYPE_VALUES = [
  "PRAISE",
  "CONSTRUCTIVE",
  "GENERAL",
] as const satisfies readonly FeedbackType[];

export const FEEDBACK_TYPE_FILTER_VALUES = ["all", ...FEEDBACK_TYPE_VALUES] as const;
export type FeedbackTypeFilter = (typeof FEEDBACK_TYPE_FILTER_VALUES)[number];

export const FEEDBACK_SORT_BY_VALUES = [
  "createdAt",
  "type",
] as const satisfies readonly NonNullable<FeedbackListQuery["sortBy"]>[];
export type FeedbackSortBy = (typeof FEEDBACK_SORT_BY_VALUES)[number];

export const FEEDBACK_CONTENT_MIN_LENGTH = 1;
export const FEEDBACK_CONTENT_MAX_LENGTH = 3000;

export const FEEDBACK_TYPE_KEYS: Record<FeedbackType, string> = {
  PRAISE: "feedbackTypes.praise",
  CONSTRUCTIVE: "feedbackTypes.constructive",
  GENERAL: "feedbackTypes.general",
};

export const FEEDBACK_TYPE_BADGE: Record<
  FeedbackType,
  "success" | "warning" | "default"
> = {
  PRAISE: "success",
  CONSTRUCTIVE: "warning",
  GENERAL: "default",
};

export const FEEDBACK_SORT_KEYS: Record<FeedbackSortBy, string> = {
  createdAt: "feedback.sort.createdAt",
  type: "feedback.sort.type",
};

export function isGoalStatus(value: string): value is GoalStatus {
  return (GOAL_STATUS_VALUES as readonly string[]).includes(value);
}

export function isGoalStatusFilter(value: string): value is GoalStatusFilter {
  return (GOAL_STATUS_FILTER_VALUES as readonly string[]).includes(value);
}

export function isGoalSortBy(value: string): value is GoalSortBy {
  return (GOAL_SORT_BY_VALUES as readonly string[]).includes(value);
}

export function isFeedbackType(value: string): value is FeedbackType {
  return (FEEDBACK_TYPE_VALUES as readonly string[]).includes(value);
}

export function isFeedbackTypeFilter(value: string): value is FeedbackTypeFilter {
  return (FEEDBACK_TYPE_FILTER_VALUES as readonly string[]).includes(value);
}

export function isFeedbackSortBy(value: string): value is FeedbackSortBy {
  return (FEEDBACK_SORT_BY_VALUES as readonly string[]).includes(value);
}

export function isValidPerformanceDateOnly(value: string): boolean {
  if (!PERFORMANCE_DATE_ONLY_PATTERN.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined) {
    return false;
  }
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}
