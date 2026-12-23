import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  LEAVE_DEFAULT_SORT_ORDER,
  LEAVE_MAX_RANGE_DAYS,
  LEAVE_PAGE_SIZE,
  LEAVE_REQUEST_SORT_BY_VALUES,
  LEAVE_STATUS_FILTER_VALUES,
  getLeaveBalanceYears,
  isLeaveRequestSortBy,
  isLeaveStatusFilter,
} from "@/features/leave/leave-config";
import { resolveLeaveError } from "@/features/leave/leave-errors";
import { createApplyLeaveSchema, createReviewLeaveSchema } from "@/features/leave/leave-schemas";
import {
  EMPTY_APPLY_LEAVE_FORM_VALUES,
  EMPTY_REVIEW_LEAVE_FORM_VALUES,
  EMPTY_TEAM_LEAVE_REQUEST_FILTERS,
  applyLeaveFormValuesToInput,
  buildMyLeaveRequestsQuery,
  buildTeamLeaveRequestsQuery,
  canUserCancelRequest,
  getLeaveMutationInvalidationKeys,
  getLeaveWorkflowStepState,
  hasMyLeaveRequestFilters,
  hasTeamLeaveRequestFilters,
  isUserEligibleReviewer,
  leaveStatusAllowsCancel,
  reviewLeaveFormValuesToInput,
} from "@/features/leave/leave-utils";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import type { LeaveRequest } from "@/types/api";

const t = createTranslator<Record<string, unknown>, "leave">({
  locale: "en",
  messages: enMessages,
  namespace: "leave",
});

const tBn = createTranslator<Record<string, unknown>, "leave">({
  locale: "bn",
  messages: bnMessages,
  namespace: "leave",
});

const tHi = createTranslator<Record<string, unknown>, "leave">({
  locale: "hi",
  messages: hiMessages,
  namespace: "leave",
});

function makeRequest(overrides: Partial<LeaveRequest> = {}): LeaveRequest {
  return {
    id: "leave-1",
    employeeId: "emp-1",
    employee: {
      id: "emp-1",
      employeeCode: "EMP-001",
      firstName: "Ayesha",
      lastName: "Rahman",
      fullName: "Ayesha Rahman",
      departmentId: "dep-1",
      department: { id: "dep-1", name: "Engineering" },
      managerId: "mgr-1",
    },
    leaveTypeId: "type-1",
    leaveType: { id: "type-1", name: "Annual Leave", code: "ANNUAL" },
    startDate: "2026-03-02T00:00:00.000Z",
    endDate: "2026-03-04T00:00:00.000Z",
    totalDays: 3,
    reason: "Family trip",
    status: "PENDING",
    workflowId: "wf-1",
    workflow: {
      id: "wf-1",
      name: "Leave approval",
      isActive: true,
      steps: [
        { role: "DEPARTMENT_MANAGER", name: "Line manager" },
        { role: "HR_MANAGER" },
      ],
    },
    currentStep: 0,
    currentStepRole: "DEPARTMENT_MANAGER",
    reviewedByUserId: null,
    reviewedBy: null,
    reviewedAt: null,
    reviewNote: null,
    createdAt: "2026-02-20T09:00:00.000Z",
    updatedAt: "2026-02-20T09:00:00.000Z",
    ...overrides,
  };
}

describe("leave config", () => {
  it("defines page size, status filters and sortable fields", () => {
    expect(LEAVE_PAGE_SIZE).toBe(10);
    expect(LEAVE_DEFAULT_SORT_ORDER).toBe("desc");
    expect(LEAVE_MAX_RANGE_DAYS).toBe(366);
    expect(LEAVE_STATUS_FILTER_VALUES).toEqual([
      "all",
      "PENDING",
      "APPROVED",
      "REJECTED",
      "CANCELLED",
    ]);
    expect(LEAVE_REQUEST_SORT_BY_VALUES).toEqual(["createdAt", "startDate", "updatedAt"]);
  });

  it("narrows status filters and sort fields", () => {
    expect(isLeaveStatusFilter("all")).toBe(true);
    expect(isLeaveStatusFilter("PENDING")).toBe(true);
    expect(isLeaveStatusFilter("APPROVED")).toBe(true);
    expect(isLeaveStatusFilter("UNKNOWN")).toBe(false);
    expect(isLeaveStatusFilter("")).toBe(false);

    expect(isLeaveRequestSortBy("createdAt")).toBe(true);
    expect(isLeaveRequestSortBy("startDate")).toBe(true);
    expect(isLeaveRequestSortBy("updatedAt")).toBe(true);
    expect(isLeaveRequestSortBy("endDate")).toBe(false);
    expect(isLeaveRequestSortBy("status")).toBe(false);
  });

  it("builds balance year options around the current year", () => {
    expect(getLeaveBalanceYears(new Date(2026, 5, 15))).toEqual([2027, 2026, 2025, 2024]);
  });
});

describe("leave schemas", () => {
  const schema = createApplyLeaveSchema(t);

  it("accepts valid leave applications and trims the reason", () => {
    const result = schema.safeParse({
      leaveTypeId: "type-1",
      startDate: "2026-03-02",
      endDate: "2026-03-04",
      reason: "  Family trip  ",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.reason).toBe("Family trip");
    }
    expect(
      schema.safeParse({
        leaveTypeId: "type-1",
        startDate: "2026-03-02",
        endDate: "2026-03-02",
        reason: "",
      }).success,
    ).toBe(true);
  });

  it("requires leave type and both dates", () => {
    const missingType = schema.safeParse({
      leaveTypeId: "   ",
      startDate: "2026-03-02",
      endDate: "2026-03-04",
      reason: "",
    });
    expect(missingType.success).toBe(false);
    if (!missingType.success) {
      expect(missingType.error.issues[0]?.path).toEqual(["leaveTypeId"]);
      expect(missingType.error.issues[0]?.message).toBe(
        enMessages.leave.apply.validation.leaveTypeRequired,
      );
    }

    const missingDates = schema.safeParse({
      leaveTypeId: "type-1",
      startDate: " ",
      endDate: "",
      reason: "",
    });
    expect(missingDates.success).toBe(false);
    if (!missingDates.success) {
      const paths = missingDates.error.issues.map((issue) => issue.path);
      expect(paths).toContainEqual(["startDate"]);
      expect(paths).toContainEqual(["endDate"]);
    }
  });

  it("rejects end dates before start dates, cross-year ranges and long reasons", () => {
    const reversed = schema.safeParse({
      leaveTypeId: "type-1",
      startDate: "2026-03-04",
      endDate: "2026-03-02",
      reason: "",
    });
    expect(reversed.success).toBe(false);
    if (!reversed.success) {
      expect(reversed.error.issues[0]?.path).toEqual(["endDate"]);
      expect(reversed.error.issues[0]?.message).toBe(
        enMessages.leave.apply.validation.endBeforeStart,
      );
    }

    const crossYear = schema.safeParse({
      leaveTypeId: "type-1",
      startDate: "2025-12-30",
      endDate: "2026-01-02",
      reason: "",
    });
    expect(crossYear.success).toBe(false);
    if (!crossYear.success) {
      expect(crossYear.error.issues[0]?.path).toEqual(["endDate"]);
      expect(crossYear.error.issues[0]?.message).toBe(
        enMessages.leave.apply.validation.multiYear,
      );
    }

    const longReason = schema.safeParse({
      leaveTypeId: "type-1",
      startDate: "2026-03-02",
      endDate: "2026-03-04",
      reason: "r".repeat(1001),
    });
    expect(longReason.success).toBe(false);
    if (!longReason.success) {
      expect(longReason.error.issues[0]?.path).toEqual(["reason"]);
      expect(longReason.error.issues[0]?.message).toBe(
        enMessages.leave.apply.validation.reasonTooLong.replace("{max}", "1000"),
      );
    }
  });

  it("validates review notes against the backend limit", () => {
    const reviewSchema = createReviewLeaveSchema(t);
    expect(reviewSchema.safeParse({ note: "  Looks good  " }).success).toBe(true);
    const tooLong = reviewSchema.safeParse({ note: "n".repeat(1001) });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.message).toBe(
        enMessages.leave.detail.review.noteTooLong.replace("{max}", "1000"),
      );
    }
  });
});

describe("leave request query building", () => {
  it("builds my request queries with trimmed leave type and optional status", () => {
    expect(buildMyLeaveRequestsQuery(1, EMPTY_TEAM_LEAVE_REQUEST_FILTERS)).toEqual({
      page: 1,
      limit: LEAVE_PAGE_SIZE,
      sortBy: "createdAt",
      sortOrder: "desc",
    });

    expect(
      buildMyLeaveRequestsQuery(2, {
        status: "PENDING",
        leaveTypeId: "  type-1  ",
        sortBy: "startDate",
        sortOrder: "asc",
      }),
    ).toEqual({
      page: 2,
      limit: LEAVE_PAGE_SIZE,
      status: "PENDING",
      leaveTypeId: "type-1",
      sortBy: "startDate",
      sortOrder: "asc",
    });
  });

  it("builds team request queries with employee and date range filters", () => {
    expect(
      buildTeamLeaveRequestsQuery(3, {
        status: "APPROVED",
        leaveTypeId: "type-1",
        employeeId: "  emp-9  ",
        from: " 2026-01-01 ",
        to: "2026-01-31",
        sortBy: "updatedAt",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 3,
      limit: LEAVE_PAGE_SIZE,
      status: "APPROVED",
      leaveTypeId: "type-1",
      employeeId: "emp-9",
      from: "2026-01-01",
      to: "2026-01-31",
      sortBy: "updatedAt",
      sortOrder: "desc",
    });

    expect(buildTeamLeaveRequestsQuery(1, EMPTY_TEAM_LEAVE_REQUEST_FILTERS)).toEqual({
      page: 1,
      limit: LEAVE_PAGE_SIZE,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
  });

  it("detects active filters", () => {
    expect(hasMyLeaveRequestFilters(EMPTY_TEAM_LEAVE_REQUEST_FILTERS)).toBe(false);
    expect(
      hasMyLeaveRequestFilters({ ...EMPTY_TEAM_LEAVE_REQUEST_FILTERS, status: "REJECTED" }),
    ).toBe(true);
    expect(
      hasMyLeaveRequestFilters({ ...EMPTY_TEAM_LEAVE_REQUEST_FILTERS, leaveTypeId: "type-1" }),
    ).toBe(true);

    expect(hasTeamLeaveRequestFilters(EMPTY_TEAM_LEAVE_REQUEST_FILTERS)).toBe(false);
    expect(
      hasTeamLeaveRequestFilters({ ...EMPTY_TEAM_LEAVE_REQUEST_FILTERS, employeeId: "emp-1" }),
    ).toBe(true);
    expect(
      hasTeamLeaveRequestFilters({ ...EMPTY_TEAM_LEAVE_REQUEST_FILTERS, from: "2026-01-01" }),
    ).toBe(true);
    expect(
      hasTeamLeaveRequestFilters({ ...EMPTY_TEAM_LEAVE_REQUEST_FILTERS, to: "2026-01-31" }),
    ).toBe(true);
    expect(
      hasTeamLeaveRequestFilters({ ...EMPTY_TEAM_LEAVE_REQUEST_FILTERS, sortBy: "startDate" }),
    ).toBe(false);
  });
});

describe("leave request mutation serialization", () => {
  it("converts apply form values and blank reasons", () => {
    expect(
      applyLeaveFormValuesToInput({
        ...EMPTY_APPLY_LEAVE_FORM_VALUES,
        leaveTypeId: " type-1 ",
        startDate: "2026-03-02",
        endDate: "2026-03-04",
        reason: "  Family trip  ",
      }),
    ).toEqual({
      leaveTypeId: "type-1",
      startDate: "2026-03-02",
      endDate: "2026-03-04",
      reason: "Family trip",
    });

    expect(
      applyLeaveFormValuesToInput({
        ...EMPTY_APPLY_LEAVE_FORM_VALUES,
        leaveTypeId: "type-1",
        startDate: "2026-03-02",
        endDate: "2026-03-04",
        reason: "   ",
      }),
    ).toEqual({
      leaveTypeId: "type-1",
      startDate: "2026-03-02",
      endDate: "2026-03-04",
      reason: null,
    });
  });

  it("converts review notes and blank notes", () => {
    expect(reviewLeaveFormValuesToInput({ note: "  Please share handover  " })).toEqual({
      note: "Please share handover",
    });
    expect(
      reviewLeaveFormValuesToInput({ ...EMPTY_REVIEW_LEAVE_FORM_VALUES, note: "   " }),
    ).toEqual({ note: null });
  });

  it("lists all query roots invalidated after leave mutations", () => {
    expect(getLeaveMutationInvalidationKeys()).toEqual([
      queryKeys.leave.requestsAll,
      queryKeys.leave.balancesAll,
      queryKeys.analytics.dashboard,
    ]);
  });
});

describe("leave request permissions and workflow helpers", () => {
  it("allows cancelling only pending or approved requests", () => {
    expect(leaveStatusAllowsCancel("PENDING")).toBe(true);
    expect(leaveStatusAllowsCancel("APPROVED")).toBe(true);
    expect(leaveStatusAllowsCancel("REJECTED")).toBe(false);
    expect(leaveStatusAllowsCancel("CANCELLED")).toBe(false);
  });

  it("allows owners and leave managers to cancel eligible requests", () => {
    const pending = makeRequest();
    expect(
      canUserCancelRequest(pending, { employeeId: "emp-1", canApply: true, canManage: false }),
    ).toBe(true);
    expect(
      canUserCancelRequest(pending, { employeeId: "emp-2", canApply: true, canManage: false }),
    ).toBe(false);
    expect(
      canUserCancelRequest(pending, { employeeId: "emp-2", canApply: true, canManage: true }),
    ).toBe(true);
    expect(
      canUserCancelRequest(pending, { employeeId: null, canApply: true, canManage: true }),
    ).toBe(true);
    expect(
      canUserCancelRequest(
        makeRequest({ status: "REJECTED" }),
        { employeeId: "emp-1", canApply: true, canManage: true },
      ),
    ).toBe(false);
    expect(
      canUserCancelRequest(pending, { employeeId: "emp-1", canApply: false, canManage: true }),
    ).toBe(false);
  });

  it("determines reviewer eligibility from workflow steps and role", () => {
    const pending = makeRequest();
    const manager = { role: "DEPARTMENT_MANAGER" as const, employeeId: "mgr-1" };
    expect(isUserEligibleReviewer(pending, manager, true)).toBe(true);
    expect(
      isUserEligibleReviewer(pending, { role: "HR_MANAGER", employeeId: "hr-1" }, true),
    ).toBe(false);
    expect(isUserEligibleReviewer(pending, manager, false)).toBe(false);
    expect(isUserEligibleReviewer(pending, null, true)).toBe(false);
    expect(
      isUserEligibleReviewer(makeRequest({ status: "APPROVED" }), manager, true),
    ).toBe(false);

    const noWorkflow = makeRequest({
      workflow: null,
      workflowId: null,
      currentStepRole: null,
    });
    expect(
      isUserEligibleReviewer(
        noWorkflow,
        { role: "COMPANY_ADMIN", employeeId: null },
        true,
      ),
    ).toBe(true);
    expect(
      isUserEligibleReviewer(noWorkflow, { role: "HR_MANAGER", employeeId: "hr-1" }, true),
    ).toBe(true);
    expect(
      isUserEligibleReviewer(
        noWorkflow,
        { role: "DEPARTMENT_MANAGER", employeeId: "mgr-1" },
        true,
      ),
    ).toBe(true);
    expect(
      isUserEligibleReviewer(noWorkflow, { role: "EMPLOYEE", employeeId: "emp-1" }, true),
    ).toBe(false);
  });

  it("computes workflow step states for each request status", () => {
    expect(getLeaveWorkflowStepState(makeRequest({ currentStep: 1 }), 0)).toBe("approved");
    expect(getLeaveWorkflowStepState(makeRequest({ currentStep: 1 }), 1)).toBe("current");
    expect(getLeaveWorkflowStepState(makeRequest({ currentStep: 1 }), 2)).toBe("upcoming");

    expect(getLeaveWorkflowStepState(makeRequest({ status: "APPROVED" }), 2)).toBe(
      "approved",
    );
    expect(getLeaveWorkflowStepState(makeRequest({ status: "REJECTED", currentStep: 1 }), 0)).toBe(
      "approved",
    );
    expect(getLeaveWorkflowStepState(makeRequest({ status: "REJECTED", currentStep: 1 }), 1)).toBe(
      "rejected",
    );
    expect(getLeaveWorkflowStepState(makeRequest({ status: "REJECTED", currentStep: 1 }), 2)).toBe(
      "upcoming",
    );
    expect(getLeaveWorkflowStepState(makeRequest({ status: "CANCELLED", currentStep: 1 }), 1)).toBe(
      "upcoming",
    );
  });
});

describe("leave error resolution", () => {
  it("localizes balance insufficiency with available and requested days", () => {
    const error = new ApiError({
      status: 400,
      code: "LEAVE_BALANCE_INSUFFICIENT",
      message: "Insufficient leave balance",
      errors: { availableDays: 2.5, requestedDays: 4, allocatedDays: 10, usedDays: 7.5 },
    });
    expect(resolveLeaveError(error, t, "en")).toBe(
      enMessages.leave.errors.balanceInsufficient
        .replace("{available}", "2.5")
        .replace("{requested}", "4"),
    );
    expect(resolveLeaveError(error, tBn, "bn")).toBe(
      bnMessages.leave.errors.balanceInsufficient
        .replace("{available}", "২.৫")
        .replace("{requested}", "৪"),
    );
    expect(resolveLeaveError(error, tHi, "hi")).toBe(
      hiMessages.leave.errors.balanceInsufficient
        .replace("{available}", "2.5")
        .replace("{requested}", "4"),
    );
  });

  it("falls back to the localized code when balance details are missing", () => {
    const error = new ApiError({
      status: 400,
      code: "LEAVE_BALANCE_INSUFFICIENT",
      message: "Insufficient leave balance",
      errors: { availableDays: "two" },
    });
    expect(resolveLeaveError(error, t, "en")).toBe(
      enMessages.leave.errors.codes.LEAVE_BALANCE_INSUFFICIENT,
    );
  });

  it("localizes known leave error codes", () => {
    for (const code of [
      "LEAVE_BALANCE_NOT_FOUND",
      "LEAVE_OVERLAP",
      "LEAVE_INVALID_DATE_RANGE",
      "LEAVE_NO_WORKING_DAYS",
      "LEAVE_REQUEST_NOT_PENDING",
      "LEAVE_REQUEST_NOT_CANCELABLE",
      "LEAVE_REQUEST_NOT_FOUND",
      "LEAVE_STEP_NOT_AUTHORIZED",
      "EMPLOYEE_PROFILE_REQUIRED",
      "VALIDATION_ERROR",
      "FORBIDDEN",
      "FEATURE_NOT_AVAILABLE",
      "UNAUTHORIZED",
    ] as const) {
      expect(
        resolveLeaveError(
          new ApiError({ status: 400, code, message: "Backend detail" }),
          t,
          "en",
        ),
      ).toBe(enMessages.leave.errors.codes[code]);
    }
  });

  it("handles network, generic and unmapped backend errors", () => {
    expect(resolveLeaveError(new NetworkError(), t, "en")).toBe(
      enMessages.leave.errors.network,
    );
    expect(resolveLeaveError(new Error("unexpected"), t, "en")).toBe(
      enMessages.leave.errors.generic,
    );
    const custom = new ApiError({
      status: 400,
      code: "SOME_NEW_CODE",
      message: "Backend detail message",
    });
    expect(resolveLeaveError(custom, t, "en")).toBe("Backend detail message");
  });
});
