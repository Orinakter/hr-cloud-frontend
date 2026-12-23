import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import { formatNumber } from "@/lib/utils/format";
import type { PerformanceReview } from "@/types/api";
import {
  MY_REVIEW_STATUS_FILTER_VALUES,
  PERFORMANCE_ALL_YEARS,
  REVIEW_DEPARTMENT_OPTIONS_QUERY,
  REVIEW_EMPLOYEE_OPTIONS_QUERY,
  REVIEW_SORT_BY_VALUES,
  REVIEW_STATUS_FILTER_VALUES,
  REVIEW_STATUS_VALUES,
  getPerformanceYears,
  isMyReviewStatusFilter,
  isPerformanceYear,
  isReviewSortBy,
  isReviewStatus,
  isReviewStatusFilter,
  isSortOrder,
} from "@/features/performance/performance-config";
import { resolvePerformanceError } from "@/features/performance/performance-errors";
import { createReviewFormSchema } from "@/features/performance/review-schemas";
import {
  EMPTY_REVIEW_FILTERS,
  buildMyReviewListQuery,
  buildReviewListQuery,
  defaultReviewFormValues,
  formatReviewRating,
  getReviewInvalidationKeys,
  getReviewNextStatus,
  hasMyReviewFilters,
  hasReviewFilters,
  isValidReviewDateOnly,
  reviewFormValuesToCreateInput,
  reviewFormValuesToUpdateInput,
  reviewToFormValues,
} from "@/features/performance/review-utils";

const t = createTranslator<Record<string, unknown>, "performance">({
  locale: "en",
  messages: enMessages,
  namespace: "performance",
});

const reviewFixture: PerformanceReview = {
  id: "rev-1",
  employeeId: "emp-1",
  employee: {
    id: "emp-1",
    employeeCode: "EMP-001",
    firstName: "Ada",
    lastName: "Lovelace",
    fullName: "Ada Lovelace",
    departmentId: "dep-1",
    department: { id: "dep-1", name: "Engineering" },
  },
  reviewerUserId: "user-1",
  reviewer: { id: "user-1", name: "Grace Hopper", email: "grace@example.com" },
  cycleName: "2026 H1 Review",
  periodStart: "2026-01-01",
  periodEnd: "2026-06-30",
  overallRating: 4,
  status: "SUBMITTED",
  strengths: "Analytical thinking",
  areasForImprovement: "Delegation",
  comments: "Consistent delivery",
  submittedAt: "2026-07-02T10:00:00.000Z",
  completedAt: null,
  feedbackCount: 2,
  createdAt: "2026-01-10T10:00:00.000Z",
  updatedAt: "2026-07-02T10:00:00.000Z",
};

function flattenKeys(value: unknown, prefix = ""): Record<string, string> {
  if (typeof value === "string") {
    return { [prefix]: value };
  }
  if (!value || typeof value !== "object") {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, child] of Object.entries(value)) {
    const nextPrefix = prefix ? `${prefix}.${key}` : key;
    Object.assign(result, flattenKeys(child, nextPrefix));
  }
  return result;
}

function placeholdersFor(value: string): string[] {
  return [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "").sort();
}

describe("performance message catalogs", () => {
  it("keeps identical keys and placeholders across en, bn and hi", () => {
    const en = flattenKeys(enMessages.performance);
    const bn = flattenKeys(bnMessages.performance);
    const hi = flattenKeys(hiMessages.performance);

    expect(Object.keys(bn).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());

    for (const key of Object.keys(en)) {
      const expected = placeholdersFor(en[key] ?? "");
      expect(placeholdersFor(bn[key] ?? "")).toEqual(expected);
      expect(placeholdersFor(hi[key] ?? "")).toEqual(expected);
    }

    expect(Object.keys(enMessages.meta.pages.performance).sort()).toEqual([
      "description",
      "title",
    ]);
    expect(Object.keys(bnMessages.meta.pages.performance).sort()).toEqual([
      "description",
      "title",
    ]);
    expect(Object.keys(hiMessages.meta.pages.performance).sort()).toEqual([
      "description",
      "title",
    ]);
  });
});

describe("performance config", () => {
  it("exposes backend-aligned status, sort, filter and lookup values", () => {
    expect(REVIEW_STATUS_VALUES).toEqual(["DRAFT", "SUBMITTED", "COMPLETED"]);
    expect(REVIEW_STATUS_FILTER_VALUES).toEqual([
      "all",
      "DRAFT",
      "SUBMITTED",
      "COMPLETED",
    ]);
    expect(MY_REVIEW_STATUS_FILTER_VALUES).toEqual([
      "all",
      "SUBMITTED",
      "COMPLETED",
    ]);
    expect(REVIEW_SORT_BY_VALUES).toEqual([
      "createdAt",
      "cycleName",
      "periodEnd",
      "overallRating",
      "status",
    ]);
    expect(isReviewStatus("DRAFT")).toBe(true);
    expect(isReviewStatus("ARCHIVED")).toBe(false);
    expect(isReviewStatusFilter("all")).toBe(true);
    expect(isReviewStatusFilter("COMPLETED")).toBe(true);
    expect(isReviewStatusFilter("archived")).toBe(false);
    expect(isMyReviewStatusFilter("DRAFT")).toBe(false);
    expect(isMyReviewStatusFilter("SUBMITTED")).toBe(true);
    expect(isMyReviewStatusFilter("all")).toBe(true);
    expect(isReviewSortBy("periodEnd")).toBe(true);
    expect(isReviewSortBy("periodStart")).toBe(false);
    expect(isSortOrder("asc")).toBe(true);
    expect(isSortOrder("desc")).toBe(true);
    expect(isSortOrder("up")).toBe(false);
    expect(isPerformanceYear(PERFORMANCE_ALL_YEARS)).toBe(true);
    expect(isPerformanceYear("2026")).toBe(true);
    expect(isPerformanceYear("26")).toBe(false);

    expect(getPerformanceYears(new Date(2026, 5, 1))).toEqual([
      2027, 2026, 2025, 2024, 2023, 2022,
    ]);
    expect(REVIEW_EMPLOYEE_OPTIONS_QUERY).toEqual({
      page: 1,
      limit: 100,
      sortBy: "firstName",
      sortOrder: "asc",
    });
    expect(REVIEW_DEPARTMENT_OPTIONS_QUERY).toEqual({
      page: 1,
      limit: 100,
      sortBy: "name",
      sortOrder: "asc",
    });
  });
});

describe("review form schema", () => {
  const schema = createReviewFormSchema(t);

  it("accepts valid minimal and full values", () => {
    expect(
      schema.safeParse({
        ...defaultReviewFormValues(),
        employeeId: "emp-1",
        cycleName: "H1 Review",
        periodStart: "2026-01-01",
        periodEnd: "2026-06-30",
      }).success,
    ).toBe(true);

    expect(
      schema.safeParse({
        ...defaultReviewFormValues(),
        employeeId: "  emp-1  ",
        cycleName: "  2026 H1 Review  ",
        periodStart: "2026-01-01",
        periodEnd: "2026-06-30",
        overallRating: "5",
        strengths: "Great work",
        areasForImprovement: "Share knowledge",
        comments: "Well done",
      }).success,
    ).toBe(true);
  });

  it("rejects missing fields, invalid dates, reversed periods, ratings and long text", () => {
    const empty = schema.safeParse(defaultReviewFormValues());
    expect(empty.success).toBe(false);
    if (!empty.success) {
      const messages = empty.error.issues.map((issue) => issue.message);
      expect(messages).toContain(enMessages.performance.reviewValidation.employeeRequired);
      expect(messages).toContain(enMessages.performance.reviewValidation.cycleNameRequired);
      expect(messages).toContain(enMessages.performance.reviewValidation.periodStartRequired);
      expect(messages).toContain(enMessages.performance.reviewValidation.periodEndRequired);
    }

    const base = {
      ...defaultReviewFormValues(),
      employeeId: "emp-1",
      cycleName: "2026 H1 Review",
      periodStart: "2026-01-01",
      periodEnd: "2026-06-30",
    };

    expect(schema.safeParse({ ...base, cycleName: "A" }).success).toBe(false);
    expect(schema.safeParse({ ...base, cycleName: "A".repeat(151) }).success).toBe(false);
    expect(schema.safeParse({ ...base, periodStart: "2026-02-30" }).success).toBe(false);
    expect(schema.safeParse({ ...base, periodEnd: "2025-12-31" }).success).toBe(false);
    expect(schema.safeParse({ ...base, overallRating: "0" }).success).toBe(false);
    expect(schema.safeParse({ ...base, overallRating: "6" }).success).toBe(false);
    expect(schema.safeParse({ ...base, overallRating: "4.5" }).success).toBe(false);
    expect(schema.safeParse({ ...base, strengths: "S".repeat(5001) }).success).toBe(false);
    expect(
      schema.safeParse({ ...base, areasForImprovement: "A".repeat(5001) }).success,
    ).toBe(false);
    expect(schema.safeParse({ ...base, comments: "C".repeat(5001) }).success).toBe(false);

    const reversed = schema.safeParse({
      ...base,
      periodStart: "2026-07-01",
      periodEnd: "2026-06-30",
    });
    expect(reversed.success).toBe(false);
    if (!reversed.success) {
      expect(reversed.error.issues.map((issue) => issue.message)).toContain(
        enMessages.performance.reviewValidation.periodEndBeforeStart,
      );
    }
  });
});

describe("review query and payload helpers", () => {
  it("builds list and my-review queries with backend params only", () => {
    expect(
      buildReviewListQuery({
        page: 0,
        employeeId: "emp-1",
        departmentId: "dep-1",
        cycleName: "  H1 Review  ",
        status: "DRAFT",
        year: "2026",
        sortBy: "periodEnd",
        sortOrder: "asc",
      }),
    ).toEqual({
      page: 1,
      limit: 10,
      employeeId: "emp-1",
      departmentId: "dep-1",
      cycleName: "H1 Review",
      status: "DRAFT",
      year: 2026,
      sortBy: "periodEnd",
      sortOrder: "asc",
    });

    expect(
      buildReviewListQuery({
        page: 2,
        employeeId: "",
        departmentId: "",
        cycleName: "",
        status: "all",
        year: PERFORMANCE_ALL_YEARS,
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 2,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    });

    expect(buildReviewListQuery({
      page: 1,
      employeeId: "",
      departmentId: "",
      cycleName: "",
      status: "all",
      year: "1800",
      sortBy: "createdAt",
      sortOrder: "desc",
    }).year).toBeUndefined();

    expect(
      buildMyReviewListQuery({
        page: 3,
        cycleName: "  H2 Review  ",
        status: "COMPLETED",
        year: "2025",
      }),
    ).toEqual({
      page: 3,
      limit: 10,
      status: "COMPLETED",
      cycleName: "H2 Review",
      year: 2025,
    });

    expect(
      buildMyReviewListQuery({
        page: 1,
        cycleName: "",
        status: "all",
        year: PERFORMANCE_ALL_YEARS,
      }),
    ).toEqual({ page: 1, limit: 10 });
  });

  it("detects active filters", () => {
    expect(hasReviewFilters(EMPTY_REVIEW_FILTERS)).toBe(false);
    expect(
      hasReviewFilters({ ...EMPTY_REVIEW_FILTERS, cycleName: "  " }),
    ).toBe(false);
    expect(hasReviewFilters({ ...EMPTY_REVIEW_FILTERS, cycleName: "H1" })).toBe(true);
    expect(hasReviewFilters({ ...EMPTY_REVIEW_FILTERS, employeeId: "emp-1" })).toBe(
      true,
    );
    expect(
      hasReviewFilters({ ...EMPTY_REVIEW_FILTERS, departmentId: "dep-1" }),
    ).toBe(true);
    expect(hasReviewFilters({ ...EMPTY_REVIEW_FILTERS, status: "SUBMITTED" })).toBe(
      true,
    );
    expect(hasReviewFilters({ ...EMPTY_REVIEW_FILTERS, year: "2026" })).toBe(true);

    const emptyMyFilters = {
      cycleName: "",
      status: "all" as const,
      year: PERFORMANCE_ALL_YEARS,
    };
    expect(hasMyReviewFilters(emptyMyFilters)).toBe(false);
    expect(hasMyReviewFilters({ ...emptyMyFilters, status: "SUBMITTED" })).toBe(true);
    expect(hasMyReviewFilters({ ...emptyMyFilters, year: "2026" })).toBe(true);
    expect(hasMyReviewFilters({ ...emptyMyFilters, cycleName: "H1" })).toBe(true);
  });

  it("validates real calendar date-only values", () => {
    expect(isValidReviewDateOnly("2026-01-01")).toBe(true);
    expect(isValidReviewDateOnly("2024-02-29")).toBe(true);
    expect(isValidReviewDateOnly("2026-02-29")).toBe(false);
    expect(isValidReviewDateOnly("2026-13-01")).toBe(false);
    expect(isValidReviewDateOnly("2026-1-1")).toBe(false);
    expect(isValidReviewDateOnly("not-a-date")).toBe(false);
  });

  it("maps form values to create and update payloads", () => {
    const values = {
      ...defaultReviewFormValues(),
      employeeId: "  emp-1  ",
      cycleName: "  2026 H1 Review  ",
      periodStart: " 2026-01-01 ",
      periodEnd: " 2026-06-30 ",
      overallRating: "4",
      strengths: "  Analytical  ",
      areasForImprovement: "   ",
      comments: "  Consistent delivery  ",
    };

    expect(reviewFormValuesToCreateInput(values)).toEqual({
      employeeId: "emp-1",
      cycleName: "2026 H1 Review",
      periodStart: "2026-01-01",
      periodEnd: "2026-06-30",
      overallRating: 4,
      strengths: "Analytical",
      areasForImprovement: null,
      comments: "Consistent delivery",
    });

    expect(reviewFormValuesToUpdateInput({ ...values, overallRating: "" })).toEqual({
      cycleName: "2026 H1 Review",
      periodStart: "2026-01-01",
      periodEnd: "2026-06-30",
      overallRating: null,
      strengths: "Analytical",
      areasForImprovement: null,
      comments: "Consistent delivery",
    });

    expect(reviewToFormValues(reviewFixture)).toEqual({
      employeeId: "emp-1",
      cycleName: "2026 H1 Review",
      periodStart: "2026-01-01",
      periodEnd: "2026-06-30",
      overallRating: "4",
      strengths: "Analytical thinking",
      areasForImprovement: "Delegation",
      comments: "Consistent delivery",
    });

    expect(
      reviewToFormValues({
        ...reviewFixture,
        overallRating: null,
        strengths: null,
        areasForImprovement: null,
        comments: null,
      }),
    ).toMatchObject({
      overallRating: "",
      strengths: "",
      areasForImprovement: "",
      comments: "",
    });
  });

  it("derives invalidation keys, lifecycle transitions and localized ratings", () => {
    expect(getReviewInvalidationKeys()).toEqual([
      queryKeys.performance.reviewsAll,
      queryKeys.performance.myReviewsAll,
      queryKeys.analytics.performanceAll,
      queryKeys.analytics.dashboard,
    ]);
    expect(getReviewInvalidationKeys({ reviewId: "rev-1" })).toContainEqual(
      queryKeys.performance.review("rev-1"),
    );

    expect(getReviewNextStatus("DRAFT")).toBe("SUBMITTED");
    expect(getReviewNextStatus("SUBMITTED")).toBe("COMPLETED");
    expect(getReviewNextStatus("COMPLETED")).toBeNull();

    expect(formatReviewRating(4, "en", t)).toBe(
      enMessages.performance.reviews.ratingValue
        .replace("{rating}", formatNumber(4, "en"))
        .replace("{max}", formatNumber(5, "en")),
    );
    expect(formatReviewRating(null, "en", t)).toBe(
      enMessages.performance.reviews.ratingUnrated,
    );
  });
});

describe("performance error resolution", () => {
  it("localizes invalid-state conflicts with the current status", () => {
    const error = new ApiError({
      status: 409,
      code: "PERFORMANCE_REVIEW_INVALID_STATE",
      message: "Only draft reviews can be edited",
      errors: { status: "SUBMITTED" },
    });
    expect(resolvePerformanceError(error, t)).toBe(
      enMessages.performance.errors.invalidState.replace(
        "{status}",
        enMessages.performance.statuses.submitted,
      ),
    );
  });

  it("falls back to catalog codes, network and generic messages", () => {
    expect(
      resolvePerformanceError(
        new ApiError({
          status: 409,
          code: "PERFORMANCE_REVIEW_INVALID_STATE",
          message: "Only draft reviews can be edited",
        }),
        t,
      ),
    ).toBe(enMessages.performance.errors.codes.PERFORMANCE_REVIEW_INVALID_STATE);

    expect(
      resolvePerformanceError(
        new ApiError({
          status: 409,
          code: "PERFORMANCE_REVIEW_INVALID_STATE",
          message: "Conflict",
          errors: { status: "UNKNOWN" },
        }),
        t,
      ),
    ).toBe(enMessages.performance.errors.codes.PERFORMANCE_REVIEW_INVALID_STATE);

    expect(
      resolvePerformanceError(
        new ApiError({
          status: 404,
          code: "PERFORMANCE_REVIEW_NOT_FOUND",
          message: "Not found",
        }),
        t,
      ),
    ).toBe(enMessages.performance.errors.codes.PERFORMANCE_REVIEW_NOT_FOUND);

    expect(resolvePerformanceError(new NetworkError(), t)).toBe(
      enMessages.performance.errors.network,
    );
    expect(resolvePerformanceError(new Error("Boom"), t)).toBe(
      enMessages.performance.errors.generic,
    );
  });
});
