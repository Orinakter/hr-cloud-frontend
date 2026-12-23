import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import { formatNumber } from "@/lib/utils/format";
import type { Feedback, Goal, PerformanceReview } from "@/types/api";
import {
  FEEDBACK_SORT_BY_VALUES,
  FEEDBACK_TYPE_FILTER_VALUES,
  FEEDBACK_TYPE_VALUES,
  GOAL_STATUS_FILTER_VALUES,
  GOAL_STATUS_VALUES,
  GOAL_SORT_BY_VALUES,
  MY_REVIEW_STATUS_FILTER_VALUES,
  PERFORMANCE_ALL_YEARS,
  REVIEW_DEPARTMENT_OPTIONS_QUERY,
  REVIEW_EMPLOYEE_OPTIONS_QUERY,
  REVIEW_SORT_BY_VALUES,
  REVIEW_STATUS_FILTER_VALUES,
  REVIEW_STATUS_VALUES,
  getPerformanceYears,
  isFeedbackSortBy,
  isFeedbackType,
  isFeedbackTypeFilter,
  isGoalSortBy,
  isGoalStatus,
  isGoalStatusFilter,
  isMyReviewStatusFilter,
  isPerformanceYear,
  isReviewSortBy,
  isReviewStatus,
  isReviewStatusFilter,
  isSortOrder,
  isValidPerformanceDateOnly,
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
import {
  createGoalFormSchema,
  createGoalProgressSchema,
} from "@/features/performance/goal-schemas";
import {
  EMPTY_GOAL_FILTERS,
  buildGoalListQuery,
  buildMyGoalListQuery,
  defaultGoalFormValues,
  formatGoalDueDate,
  formatGoalProgress,
  getGoalInvalidationKeys,
  goalFormValuesToCreateInput,
  goalFormValuesToUpdateInput,
  goalProgressFormValuesToInput,
  goalToFormValues,
  goalToProgressFormValues,
  hasGoalFilters,
  hasMyGoalFilters,
} from "@/features/performance/goal-utils";
import { createFeedbackFormSchema } from "@/features/performance/feedback-schemas";
import {
  EMPTY_FEEDBACK_FILTERS,
  buildFeedbackListQuery,
  buildMyFeedbackListQuery,
  defaultFeedbackFormValues,
  feedbackFormValuesToCreateInput,
  feedbackFormValuesToUpdateInput,
  feedbackToFormValues,
  formatFeedbackCreatedAt,
  getFeedbackInvalidationKeys,
  hasFeedbackFilters,
  hasMyFeedbackFilters,
} from "@/features/performance/feedback-utils";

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

    for (const page of ["performance", "goals", "feedback"] as const) {
      const expected = ["description", "title"];
      expect(Object.keys(enMessages.meta.pages[page]).sort()).toEqual(expected);
      expect(Object.keys(bnMessages.meta.pages[page]).sort()).toEqual(expected);
      expect(Object.keys(hiMessages.meta.pages[page]).sort()).toEqual(expected);
    }
  });
});

const goalFixture: Goal = {
  id: "goal-1",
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
  title: "Ship the v2 dashboard",
  description: "Deliver the analytics dashboard",
  dueDate: "2026-06-30",
  status: "IN_PROGRESS",
  progress: 40,
  createdByUserId: "user-1",
  createdBy: { id: "user-1", name: "Grace Hopper", email: "grace@example.com" },
  createdAt: "2026-01-10T10:00:00.000Z",
  updatedAt: "2026-02-10T10:00:00.000Z",
};

const feedbackFixture: Feedback = {
  id: "fb-1",
  employeeId: "emp-1",
  employee: goalFixture.employee,
  authorUserId: "user-1",
  author: { id: "user-1", name: "Grace Hopper", email: "grace@example.com" },
  reviewId: "rev-1",
  review: { id: "rev-1", cycleName: "2026 H1 Review", status: "SUBMITTED" },
  type: "PRAISE",
  content: "Outstanding ownership of the release.",
  createdAt: "2026-07-02T10:00:00.000Z",
};

describe("performance goals config", () => {
  it("exposes backend-aligned goal and feedback values", () => {
    expect(GOAL_STATUS_VALUES).toEqual([
      "NOT_STARTED",
      "IN_PROGRESS",
      "COMPLETED",
      "CANCELLED",
    ]);
    expect(GOAL_STATUS_FILTER_VALUES).toEqual([
      "all",
      "NOT_STARTED",
      "IN_PROGRESS",
      "COMPLETED",
      "CANCELLED",
    ]);
    expect(GOAL_SORT_BY_VALUES).toEqual([
      "createdAt",
      "dueDate",
      "title",
      "progress",
      "status",
    ]);
    expect(FEEDBACK_TYPE_VALUES).toEqual(["PRAISE", "CONSTRUCTIVE", "GENERAL"]);
    expect(FEEDBACK_TYPE_FILTER_VALUES).toEqual([
      "all",
      "PRAISE",
      "CONSTRUCTIVE",
      "GENERAL",
    ]);
    expect(FEEDBACK_SORT_BY_VALUES).toEqual(["createdAt", "type"]);

    expect(isGoalStatus("IN_PROGRESS")).toBe(true);
    expect(isGoalStatus("DONE")).toBe(false);
    expect(isGoalStatusFilter("all")).toBe(true);
    expect(isGoalStatusFilter("CANCELLED")).toBe(true);
    expect(isGoalStatusFilter("done")).toBe(false);
    expect(isGoalSortBy("dueDate")).toBe(true);
    expect(isGoalSortBy("cycleName")).toBe(false);
    expect(isFeedbackType("PRAISE")).toBe(true);
    expect(isFeedbackType("NEGATIVE")).toBe(false);
    expect(isFeedbackTypeFilter("all")).toBe(true);
    expect(isFeedbackTypeFilter("GENERAL")).toBe(true);
    expect(isFeedbackTypeFilter("negative")).toBe(false);
    expect(isFeedbackSortBy("type")).toBe(true);
    expect(isFeedbackSortBy("progress")).toBe(false);
    expect(isValidPerformanceDateOnly("2026-02-28")).toBe(true);
    expect(isValidPerformanceDateOnly("2026-02-30")).toBe(false);
  });
});

describe("goal form schema", () => {
  const schema = createGoalFormSchema(t);
  const progressSchema = createGoalProgressSchema(t);

  it("accepts minimal and full values, including an empty due date", () => {
    expect(
      schema.safeParse({
        ...defaultGoalFormValues(),
        employeeId: "emp-1",
        title: "Improve onboarding",
      }).success,
    ).toBe(true);

    expect(
      schema.safeParse({
        ...defaultGoalFormValues(),
        employeeId: "  emp-1  ",
        title: "  Improve onboarding  ",
        description: "  Guide new hires  ",
        dueDate: " 2026-06-30 ",
        status: "COMPLETED",
        progress: "100",
      }).success,
    ).toBe(true);
  });

  it("rejects missing employees, invalid titles, dates and progress", () => {
    const empty = schema.safeParse(defaultGoalFormValues());
    expect(empty.success).toBe(false);
    if (!empty.success) {
      const messages = empty.error.issues.map((issue) => issue.message);
      expect(messages).toContain(enMessages.performance.goalValidation.employeeRequired);
      expect(messages).toContain(enMessages.performance.goalValidation.titleRequired);
    }

    const base = {
      ...defaultGoalFormValues(),
      employeeId: "emp-1",
      title: "Improve onboarding",
    };
    expect(schema.safeParse({ ...base, title: "A" }).success).toBe(false);
    expect(schema.safeParse({ ...base, title: "T".repeat(201) }).success).toBe(false);
    expect(
      schema.safeParse({ ...base, description: "D".repeat(3001) }).success,
    ).toBe(false);
    expect(schema.safeParse({ ...base, dueDate: "2026-02-30" }).success).toBe(false);
    expect(schema.safeParse({ ...base, progress: "-1" }).success).toBe(false);
    expect(schema.safeParse({ ...base, progress: "101" }).success).toBe(false);
    expect(schema.safeParse({ ...base, progress: "40.5" }).success).toBe(false);
    expect(schema.safeParse({ ...base, progress: "" }).success).toBe(false);
    expect(schema.safeParse({ ...base, progress: "abc" }).success).toBe(false);

    expect(progressSchema.safeParse({ progress: "0" }).success).toBe(true);
    expect(progressSchema.safeParse({ progress: "100" }).success).toBe(true);
    expect(progressSchema.safeParse({ progress: "101" }).success).toBe(false);
  });
});

describe("feedback form schema", () => {
  const schema = createFeedbackFormSchema(t);

  it("accepts valid feedback and rejects invalid content or review ids", () => {
    expect(
      schema.safeParse({
        ...defaultFeedbackFormValues(),
        employeeId: "emp-1",
        content: "Great collaboration",
      }).success,
    ).toBe(true);

    expect(
      schema.safeParse({
        ...defaultFeedbackFormValues(),
        employeeId: "  emp-1  ",
        reviewId: " rev-1 ",
        type: "CONSTRUCTIVE",
        content: "  Share context earlier  ",
      }).success,
    ).toBe(true);

    const empty = schema.safeParse(defaultFeedbackFormValues());
    expect(empty.success).toBe(false);
    if (!empty.success) {
      const messages = empty.error.issues.map((issue) => issue.message);
      expect(messages).toContain(enMessages.performance.feedbackValidation.employeeRequired);
      expect(messages).toContain(enMessages.performance.feedbackValidation.contentRequired);
    }

    const base = {
      ...defaultFeedbackFormValues(),
      employeeId: "emp-1",
      content: "Great collaboration",
    };
    expect(schema.safeParse({ ...base, content: "" }).success).toBe(false);
    expect(
      schema.safeParse({ ...base, content: "C".repeat(3001) }).success,
    ).toBe(false);
    expect(schema.safeParse({ ...base, reviewId: "R".repeat(101) }).success).toBe(false);
  });
});

describe("goal and feedback query and payload helpers", () => {
  it("builds goal list and my-goal queries with backend params only", () => {
    expect(
      buildGoalListQuery({
        page: 0,
        employeeId: "emp-1",
        departmentId: "dep-1",
        search: "  onboarding  ",
        status: "IN_PROGRESS",
        sortBy: "dueDate",
        sortOrder: "asc",
      }),
    ).toEqual({
      page: 1,
      limit: 10,
      employeeId: "emp-1",
      departmentId: "dep-1",
      search: "onboarding",
      status: "IN_PROGRESS",
      sortBy: "dueDate",
      sortOrder: "asc",
    });

    expect(
      buildGoalListQuery({
        page: 2,
        employeeId: "",
        departmentId: "",
        search: "   ",
        status: "all",
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 2,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    });

    expect(
      buildMyGoalListQuery({
        page: 3,
        search: "  onboarding  ",
        status: "COMPLETED",
      }),
    ).toEqual({
      page: 3,
      limit: 10,
      search: "onboarding",
      status: "COMPLETED",
    });
    expect(
      buildMyGoalListQuery({ page: 1, search: "", status: "all" }),
    ).toEqual({ page: 1, limit: 10 });
  });

  it("detects active goal and feedback filters", () => {
    expect(hasGoalFilters(EMPTY_GOAL_FILTERS)).toBe(false);
    expect(hasGoalFilters({ ...EMPTY_GOAL_FILTERS, search: "  " })).toBe(false);
    expect(hasGoalFilters({ ...EMPTY_GOAL_FILTERS, search: "ship" })).toBe(true);
    expect(hasGoalFilters({ ...EMPTY_GOAL_FILTERS, employeeId: "emp-1" })).toBe(true);
    expect(hasGoalFilters({ ...EMPTY_GOAL_FILTERS, departmentId: "dep-1" })).toBe(true);
    expect(hasGoalFilters({ ...EMPTY_GOAL_FILTERS, status: "COMPLETED" })).toBe(true);

    expect(hasMyGoalFilters({ search: "", status: "all" })).toBe(false);
    expect(hasMyGoalFilters({ search: "ship", status: "all" })).toBe(true);
    expect(hasMyGoalFilters({ search: "", status: "CANCELLED" })).toBe(true);

    expect(hasFeedbackFilters(EMPTY_FEEDBACK_FILTERS)).toBe(false);
    expect(hasFeedbackFilters({ ...EMPTY_FEEDBACK_FILTERS, employeeId: "emp-1" })).toBe(
      true,
    );
    expect(
      hasFeedbackFilters({ ...EMPTY_FEEDBACK_FILTERS, departmentId: "dep-1" }),
    ).toBe(true);
    expect(hasFeedbackFilters({ ...EMPTY_FEEDBACK_FILTERS, type: "PRAISE" })).toBe(true);
    expect(hasMyFeedbackFilters({ type: "all" })).toBe(false);
    expect(hasMyFeedbackFilters({ type: "GENERAL" })).toBe(true);
  });

  it("maps goal form values to API payloads", () => {
    const values = {
      ...defaultGoalFormValues(),
      employeeId: "  emp-1  ",
      title: "  Ship the v2 dashboard  ",
      description: "  Deliver the analytics dashboard  ",
      dueDate: " 2026-06-30 ",
      status: "IN_PROGRESS" as const,
      progress: "40",
    };

    expect(goalFormValuesToCreateInput(values)).toEqual({
      employeeId: "emp-1",
      title: "Ship the v2 dashboard",
      description: "Deliver the analytics dashboard",
      dueDate: "2026-06-30",
      status: "IN_PROGRESS",
      progress: 40,
    });

    expect(
      goalFormValuesToCreateInput({
        ...values,
        description: "   ",
        dueDate: "",
      }),
    ).toMatchObject({ description: null, dueDate: null });

    expect(goalFormValuesToUpdateInput(values)).toEqual({
      title: "Ship the v2 dashboard",
      description: "Deliver the analytics dashboard",
      dueDate: "2026-06-30",
      status: "IN_PROGRESS",
      progress: 40,
    });

    expect(goalToFormValues(goalFixture)).toEqual({
      employeeId: "emp-1",
      title: "Ship the v2 dashboard",
      description: "Deliver the analytics dashboard",
      dueDate: "2026-06-30",
      status: "IN_PROGRESS",
      progress: "40",
    });

    expect(
      goalToFormValues({
        ...goalFixture,
        description: null,
        dueDate: null,
        status: "NOT_STARTED",
        progress: 0,
      }),
    ).toMatchObject({ description: "", dueDate: "", progress: "0" });

    expect(goalToProgressFormValues(goalFixture)).toEqual({ progress: "40" });
    expect(goalProgressFormValuesToInput({ progress: " 75 " })).toEqual({
      progress: 75,
    });
  });

  it("builds feedback list and my-feedback queries with backend params only", () => {
    expect(
      buildFeedbackListQuery({
        page: 0,
        employeeId: "emp-1",
        departmentId: "dep-1",
        type: "PRAISE",
        sortBy: "type",
        sortOrder: "asc",
      }),
    ).toEqual({
      page: 1,
      limit: 10,
      employeeId: "emp-1",
      departmentId: "dep-1",
      type: "PRAISE",
      sortBy: "type",
      sortOrder: "asc",
    });

    expect(
      buildFeedbackListQuery({
        page: 2,
        employeeId: "",
        departmentId: "",
        type: "all",
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 2,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    });

    expect(buildMyFeedbackListQuery({ page: 3, type: "CONSTRUCTIVE" })).toEqual({
      page: 3,
      limit: 10,
      type: "CONSTRUCTIVE",
    });
    expect(buildMyFeedbackListQuery({ page: 1, type: "all" })).toEqual({
      page: 1,
      limit: 10,
    });
  });

  it("maps feedback form values to API payloads", () => {
    const values = {
      ...defaultFeedbackFormValues(),
      employeeId: "  emp-1  ",
      reviewId: "  rev-1  ",
      type: "PRAISE" as const,
      content: "  Outstanding ownership  ",
    };

    expect(feedbackFormValuesToCreateInput(values)).toEqual({
      employeeId: "emp-1",
      reviewId: "rev-1",
      type: "PRAISE",
      content: "Outstanding ownership",
    });
    expect(feedbackFormValuesToCreateInput({ ...values, reviewId: "   " })).toMatchObject(
      { reviewId: null },
    );
    expect(feedbackFormValuesToUpdateInput(values)).toEqual({
      type: "PRAISE",
      content: "Outstanding ownership",
    });
    expect(feedbackToFormValues(feedbackFixture)).toEqual({
      employeeId: "emp-1",
      reviewId: "rev-1",
      type: "PRAISE",
      content: "Outstanding ownership of the release.",
    });
    expect(feedbackToFormValues({ ...feedbackFixture, reviewId: null })).toMatchObject({
      reviewId: "",
    });
  });

  it("derives invalidation keys and localized formatting", () => {
    expect(getGoalInvalidationKeys()).toEqual([
      queryKeys.performance.goalsAll,
      queryKeys.performance.myGoalsAll,
      queryKeys.analytics.performanceAll,
      queryKeys.analytics.dashboard,
    ]);
    expect(getGoalInvalidationKeys({ goalId: "goal-1" })).toContainEqual(
      queryKeys.performance.goal("goal-1"),
    );

    expect(getFeedbackInvalidationKeys()).toEqual([
      queryKeys.performance.feedbackAll,
      queryKeys.performance.myFeedbackAll,
      queryKeys.performance.reviewsAll,
      queryKeys.performance.myReviewsAll,
      queryKeys.analytics.performanceAll,
      queryKeys.analytics.dashboard,
    ]);
    expect(getFeedbackInvalidationKeys({ feedbackId: "fb-1" })).toContainEqual(
      queryKeys.performance.feedbackItem("fb-1"),
    );

    expect(formatGoalProgress(40, "en", t)).toBe(
      enMessages.performance.goals.progressValue.replace(
        "{progress}",
        formatNumber(40, "en"),
      ),
    );
    expect(formatGoalDueDate("2026-06-30", "en", t)).toBeTruthy();
    expect(formatGoalDueDate(null, "en", t)).toBe(
      enMessages.performance.placeholders.notSet,
    );
    expect(formatFeedbackCreatedAt(feedbackFixture.createdAt, "en")).toBeTruthy();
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

  it("localizes goal and feedback errors", () => {
    const cancelled = new ApiError({
      status: 409,
      code: "PERFORMANCE_GOAL_INVALID_STATE",
      message: "Cancelled goals cannot be updated",
      errors: { status: "CANCELLED" },
    });
    expect(resolvePerformanceError(cancelled, t)).toBe(
      enMessages.performance.errors.goalInvalidState.replace(
        "{status}",
        enMessages.performance.goalStatuses.cancelled,
      ),
    );

    expect(
      resolvePerformanceError(
        new ApiError({
          status: 409,
          code: "PERFORMANCE_GOAL_INVALID_STATE",
          message: "Conflict",
        }),
        t,
      ),
    ).toBe(enMessages.performance.errors.codes.PERFORMANCE_GOAL_INVALID_STATE);

    expect(
      resolvePerformanceError(
        new ApiError({
          status: 404,
          code: "PERFORMANCE_GOAL_NOT_FOUND",
          message: "Not found",
        }),
        t,
      ),
    ).toBe(enMessages.performance.errors.codes.PERFORMANCE_GOAL_NOT_FOUND);

    expect(
      resolvePerformanceError(
        new ApiError({
          status: 404,
          code: "PERFORMANCE_FEEDBACK_NOT_FOUND",
          message: "Not found",
        }),
        t,
      ),
    ).toBe(enMessages.performance.errors.codes.PERFORMANCE_FEEDBACK_NOT_FOUND);
  });
});
