import type { FeedbackListQuery } from "@/lib/api/performance";
import { queryKeys } from "@/lib/queries/keys";
import { formatDate } from "@/lib/utils/format";
import type {
  CreateFeedbackInput,
  Feedback,
  FeedbackType,
  SortOrder,
  UpdateFeedbackInput,
} from "@/types/api";
import {
  PERFORMANCE_PAGE_SIZE,
  type FeedbackSortBy,
  type FeedbackTypeFilter,
} from "./performance-config";
import type { FeedbackFormValues } from "./feedback-schemas";

export interface FeedbackFilters {
  employeeId: string;
  departmentId: string;
  type: FeedbackTypeFilter;
}

export const EMPTY_FEEDBACK_FILTERS: FeedbackFilters = {
  employeeId: "",
  departmentId: "",
  type: "all",
};

export interface FeedbackListQueryInput {
  page: number;
  employeeId: string;
  departmentId: string;
  type: FeedbackTypeFilter;
  sortBy: FeedbackSortBy;
  sortOrder: SortOrder;
}

export interface MyFeedbackListQueryInput {
  page: number;
  type: FeedbackTypeFilter;
}

export function buildFeedbackListQuery(input: FeedbackListQueryInput): FeedbackListQuery {
  const page = Number.isFinite(input.page) && input.page >= 1 ? Math.floor(input.page) : 1;
  return {
    page,
    limit: PERFORMANCE_PAGE_SIZE,
    ...(input.employeeId ? { employeeId: input.employeeId } : {}),
    ...(input.departmentId ? { departmentId: input.departmentId } : {}),
    ...(input.type !== "all" ? { type: input.type } : {}),
    sortBy: input.sortBy,
    sortOrder: input.sortOrder,
  };
}

export function buildMyFeedbackListQuery(input: MyFeedbackListQueryInput) {
  const page = Number.isFinite(input.page) && input.page >= 1 ? Math.floor(input.page) : 1;
  return {
    page,
    limit: PERFORMANCE_PAGE_SIZE,
    ...(input.type !== "all" ? { type: input.type as FeedbackType } : {}),
  };
}

export function hasFeedbackFilters(filters: FeedbackFilters): boolean {
  return (
    filters.employeeId !== "" ||
    filters.departmentId !== "" ||
    filters.type !== "all"
  );
}

export function hasMyFeedbackFilters(filters: { type: FeedbackTypeFilter }): boolean {
  return filters.type !== "all";
}

export function defaultFeedbackFormValues(): FeedbackFormValues {
  return {
    employeeId: "",
    reviewId: "",
    type: "GENERAL",
    content: "",
  };
}

export function feedbackToFormValues(feedback: Feedback): FeedbackFormValues {
  return {
    employeeId: feedback.employeeId,
    reviewId: feedback.reviewId ?? "",
    type: feedback.type,
    content: feedback.content,
  };
}

/** Converts validated form values to the `POST /performance/feedback` payload. */
export function feedbackFormValuesToCreateInput(
  values: FeedbackFormValues,
): CreateFeedbackInput {
  const reviewId = values.reviewId.trim();
  return {
    employeeId: values.employeeId.trim(),
    reviewId: reviewId ? reviewId : null,
    type: values.type,
    content: values.content.trim(),
  };
}

/** Converts validated form values to the `PATCH /performance/feedback/{id}` payload. */
export function feedbackFormValuesToUpdateInput(
  values: FeedbackFormValues,
): UpdateFeedbackInput {
  return {
    type: values.type,
    content: values.content.trim(),
  };
}

export function getFeedbackInvalidationKeys(options?: {
  feedbackId?: string | null;
}) {
  return [
    queryKeys.performance.feedbackAll,
    queryKeys.performance.myFeedbackAll,
    ...(options?.feedbackId
      ? [queryKeys.performance.feedbackItem(options.feedbackId)]
      : []),
    queryKeys.performance.reviewsAll,
    queryKeys.performance.myReviewsAll,
    queryKeys.analytics.performanceAll,
    queryKeys.analytics.dashboard,
  ] as const;
}

export function formatFeedbackCreatedAt(
  createdAt: string,
  locale: string,
): string {
  return formatDate(createdAt, locale);
}
