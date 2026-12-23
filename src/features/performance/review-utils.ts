import type { useTranslations } from "next-intl";
import type { ReviewListQuery } from "@/lib/api/performance";
import { queryKeys } from "@/lib/queries/keys";
import { formatNumber } from "@/lib/utils/format";
import type {
  CreateReviewInput,
  PerformanceReview,
  ReviewStatus,
  SortOrder,
  UpdateReviewInput,
} from "@/types/api";
import {
  PERFORMANCE_ALL_YEARS,
  PERFORMANCE_DATE_ONLY_PATTERN,
  PERFORMANCE_PAGE_SIZE,
  REVIEW_RATING_MAX,
  type ReviewSortBy,
  type ReviewStatusFilter,
} from "./performance-config";
import type { ReviewFormValues } from "./review-schemas";

type PerformanceTranslator = ReturnType<typeof useTranslations<"performance">>;

export type MyReviewStatusFilter = "all" | "SUBMITTED" | "COMPLETED";

export interface ReviewFilters {
  employeeId: string;
  departmentId: string;
  cycleName: string;
  status: ReviewStatusFilter;
  year: string;
}

export const EMPTY_REVIEW_FILTERS: ReviewFilters = {
  employeeId: "",
  departmentId: "",
  cycleName: "",
  status: "all",
  year: PERFORMANCE_ALL_YEARS,
};

export interface ReviewListQueryInput {
  page: number;
  employeeId: string;
  departmentId: string;
  cycleName: string;
  status: ReviewStatusFilter;
  year: string;
  sortBy: ReviewSortBy;
  sortOrder: SortOrder;
}

export interface MyReviewListQueryInput {
  page: number;
  cycleName: string;
  status: MyReviewStatusFilter;
  year: string;
}

function parseYearFilter(year: string): number | undefined {
  if (!/^\d{4}$/.test(year)) {
    return undefined;
  }
  const parsed = Number(year);
  return parsed >= 2000 && parsed <= 2100 ? parsed : undefined;
}

export function buildReviewListQuery(input: ReviewListQueryInput): ReviewListQuery {
  const page = Number.isFinite(input.page) && input.page >= 1 ? Math.floor(input.page) : 1;
  const cycleName = input.cycleName.trim();
  const year = parseYearFilter(input.year);
  return {
    page,
    limit: PERFORMANCE_PAGE_SIZE,
    ...(input.employeeId ? { employeeId: input.employeeId } : {}),
    ...(input.departmentId ? { departmentId: input.departmentId } : {}),
    ...(cycleName ? { cycleName } : {}),
    ...(input.status !== "all" ? { status: input.status } : {}),
    ...(year !== undefined ? { year } : {}),
    sortBy: input.sortBy,
    sortOrder: input.sortOrder,
  };
}

export function buildMyReviewListQuery(input: MyReviewListQueryInput) {
  const page = Number.isFinite(input.page) && input.page >= 1 ? Math.floor(input.page) : 1;
  const cycleName = input.cycleName.trim();
  const year = parseYearFilter(input.year);
  return {
    page,
    limit: PERFORMANCE_PAGE_SIZE,
    ...(input.status !== "all" ? { status: input.status as ReviewStatus } : {}),
    ...(cycleName ? { cycleName } : {}),
    ...(year !== undefined ? { year } : {}),
  };
}

export function hasReviewFilters(filters: ReviewFilters): boolean {
  return (
    filters.employeeId !== "" ||
    filters.departmentId !== "" ||
    filters.cycleName.trim().length > 0 ||
    filters.status !== "all" ||
    filters.year !== PERFORMANCE_ALL_YEARS
  );
}

export function hasMyReviewFilters(filters: {
  cycleName: string;
  status: MyReviewStatusFilter;
  year: string;
}): boolean {
  return (
    filters.cycleName.trim().length > 0 ||
    filters.status !== "all" ||
    filters.year !== PERFORMANCE_ALL_YEARS
  );
}

export function isValidReviewDateOnly(value: string): boolean {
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

export function defaultReviewFormValues(): ReviewFormValues {
  return {
    employeeId: "",
    cycleName: "",
    periodStart: "",
    periodEnd: "",
    overallRating: "",
    strengths: "",
    areasForImprovement: "",
    comments: "",
  };
}

export function reviewToFormValues(review: PerformanceReview): ReviewFormValues {
  return {
    employeeId: review.employeeId,
    cycleName: review.cycleName,
    periodStart: review.periodStart,
    periodEnd: review.periodEnd,
    overallRating: review.overallRating === null ? "" : String(review.overallRating),
    strengths: review.strengths ?? "",
    areasForImprovement: review.areasForImprovement ?? "",
    comments: review.comments ?? "",
  };
}

function normalizeOptionalText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeRating(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const rating = Number(trimmed);
  return Number.isInteger(rating) ? rating : null;
}

function baseReviewPayload(values: ReviewFormValues) {
  return {
    cycleName: values.cycleName.trim(),
    periodStart: values.periodStart.trim(),
    periodEnd: values.periodEnd.trim(),
    overallRating: normalizeRating(values.overallRating),
    strengths: normalizeOptionalText(values.strengths),
    areasForImprovement: normalizeOptionalText(values.areasForImprovement),
    comments: normalizeOptionalText(values.comments),
  };
}

/** Converts validated form values to the `POST /performance/reviews` payload. */
export function reviewFormValuesToCreateInput(
  values: ReviewFormValues,
): CreateReviewInput {
  return {
    employeeId: values.employeeId.trim(),
    ...baseReviewPayload(values),
  };
}

/** Converts validated form values to the `PATCH /performance/reviews/{id}` payload. */
export function reviewFormValuesToUpdateInput(
  values: ReviewFormValues,
): UpdateReviewInput {
  return baseReviewPayload(values);
}

export function getReviewInvalidationKeys(options?: {
  reviewId?: string | null;
}) {
  return [
    queryKeys.performance.reviewsAll,
    queryKeys.performance.myReviewsAll,
    ...(options?.reviewId ? [queryKeys.performance.review(options.reviewId)] : []),
    queryKeys.analytics.performanceAll,
    queryKeys.analytics.dashboard,
  ] as const;
}

export function getReviewNextStatus(status: ReviewStatus): ReviewStatus | null {
  if (status === "DRAFT") {
    return "SUBMITTED";
  }
  if (status === "SUBMITTED") {
    return "COMPLETED";
  }
  return null;
}

/** Formats a review rating or a localized unrated placeholder. */
export function formatReviewRating(
  rating: number | null,
  locale: string,
  t: PerformanceTranslator,
): string {
  if (rating === null) {
    return t("reviews.ratingUnrated");
  }
  return t("reviews.ratingValue", {
    rating: formatNumber(rating, locale),
    max: formatNumber(REVIEW_RATING_MAX, locale),
  });
}
