import type { EmployeeListQuery } from "@/lib/api/employees";
import type {
  LeaveRequestListQuery,
  LeaveTypeListQuery,
  MyLeaveRequestsQuery,
} from "@/lib/api/leave";
import { queryKeys } from "@/lib/queries/keys";
import type {
  ApplyLeaveInput,
  LeaveRequest,
  LeaveRequestStatus,
  ReviewLeaveInput,
  Role,
  SortOrder,
} from "@/types/api";
import {
  LEAVE_DEFAULT_SORT_ORDER,
  LEAVE_PAGE_SIZE,
  type LeaveRequestSortBy,
  type LeaveStatusFilter,
  type LeaveWorkflowStepState,
} from "./leave-config";
import type { ApplyLeaveFormValues, ReviewLeaveFormValues } from "./leave-schemas";

export const LEAVE_TYPE_OPTIONS_QUERY: LeaveTypeListQuery = {
  page: 1,
  limit: 100,
  sortBy: "name",
  sortOrder: "asc",
};

export const LEAVE_ACTIVE_TYPE_OPTIONS_QUERY: LeaveTypeListQuery = {
  page: 1,
  limit: 100,
  isActive: true,
  sortBy: "name",
  sortOrder: "asc",
};

export const LEAVE_EMPLOYEE_OPTIONS_QUERY: EmployeeListQuery = {
  page: 1,
  limit: 100,
  sortBy: "firstName",
  sortOrder: "asc",
};

export interface MyLeaveRequestFilters {
  status: LeaveStatusFilter;
  leaveTypeId: string;
  sortBy: LeaveRequestSortBy;
  sortOrder: SortOrder;
}

export interface TeamLeaveRequestFilters extends MyLeaveRequestFilters {
  employeeId: string;
  from: string;
  to: string;
}

export const EMPTY_MY_LEAVE_REQUEST_FILTERS: MyLeaveRequestFilters = {
  status: "all",
  leaveTypeId: "",
  sortBy: "createdAt",
  sortOrder: LEAVE_DEFAULT_SORT_ORDER,
};

export const EMPTY_TEAM_LEAVE_REQUEST_FILTERS: TeamLeaveRequestFilters = {
  ...EMPTY_MY_LEAVE_REQUEST_FILTERS,
  employeeId: "",
  from: "",
  to: "",
};

export const EMPTY_APPLY_LEAVE_FORM_VALUES: ApplyLeaveFormValues = {
  leaveTypeId: "",
  startDate: "",
  endDate: "",
  reason: "",
};

export const EMPTY_REVIEW_LEAVE_FORM_VALUES: ReviewLeaveFormValues = {
  note: "",
};

export function hasMyLeaveRequestFilters(filters: MyLeaveRequestFilters): boolean {
  return filters.status !== "all" || filters.leaveTypeId.trim() !== "";
}

export function hasTeamLeaveRequestFilters(filters: TeamLeaveRequestFilters): boolean {
  return (
    hasMyLeaveRequestFilters(filters) ||
    filters.employeeId.trim() !== "" ||
    filters.from.trim() !== "" ||
    filters.to.trim() !== ""
  );
}

export function buildMyLeaveRequestsQuery(
  page: number,
  filters: MyLeaveRequestFilters,
): MyLeaveRequestsQuery {
  const leaveTypeId = filters.leaveTypeId.trim();
  return {
    page: Math.max(1, Math.trunc(page)),
    limit: LEAVE_PAGE_SIZE,
    sortBy: filters.sortBy,
    sortOrder: filters.sortOrder,
    ...(filters.status !== "all" ? { status: filters.status } : {}),
    ...(leaveTypeId ? { leaveTypeId } : {}),
  };
}

export function buildTeamLeaveRequestsQuery(
  page: number,
  filters: TeamLeaveRequestFilters,
): LeaveRequestListQuery {
  const base = buildMyLeaveRequestsQuery(page, filters);
  const employeeId = filters.employeeId.trim();
  const from = filters.from.trim();
  const to = filters.to.trim();
  return {
    ...base,
    ...(employeeId ? { employeeId } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
}

export function applyLeaveFormValuesToInput(values: ApplyLeaveFormValues): ApplyLeaveInput {
  const reason = values.reason.trim();
  return {
    leaveTypeId: values.leaveTypeId.trim(),
    startDate: values.startDate.trim(),
    endDate: values.endDate.trim(),
    reason: reason.length > 0 ? reason : null,
  };
}

export function reviewLeaveFormValuesToInput(values: ReviewLeaveFormValues): ReviewLeaveInput {
  const note = values.note.trim();
  return { note: note.length > 0 ? note : null };
}

export function leaveStatusAllowsCancel(status: LeaveRequestStatus): boolean {
  return status === "PENDING" || status === "APPROVED";
}

export function canUserCancelRequest(
  request: Pick<LeaveRequest, "status" | "employeeId">,
  options: { employeeId: string | null; canApply: boolean; canManage: boolean },
): boolean {
  if (!options.canApply || !leaveStatusAllowsCancel(request.status)) {
    return false;
  }
  const isOwner = options.employeeId !== null && request.employeeId === options.employeeId;
  return isOwner || options.canManage;
}

export function isUserEligibleReviewer(
  request: Pick<LeaveRequest, "status" | "workflow" | "currentStepRole">,
  user: { role: Role; employeeId: string | null } | null,
  canApprove: boolean,
): boolean {
  if (!user || !canApprove || request.status !== "PENDING") {
    return false;
  }
  const steps = request.workflow?.steps ?? [];
  if (steps.length > 0) {
    return request.currentStepRole !== null && request.currentStepRole === user.role;
  }
  return (
    user.role === "COMPANY_ADMIN" ||
    user.role === "HR_MANAGER" ||
    user.role === "DEPARTMENT_MANAGER"
  );
}

export function getLeaveWorkflowStepState(
  request: Pick<LeaveRequest, "status" | "currentStep">,
  index: number,
): LeaveWorkflowStepState {
  if (request.status === "APPROVED") {
    return "approved";
  }
  if (request.status === "REJECTED") {
    if (index < request.currentStep) {
      return "approved";
    }
    if (index === request.currentStep) {
      return "rejected";
    }
    return "upcoming";
  }
  if (request.status === "PENDING") {
    if (index < request.currentStep) {
      return "approved";
    }
    if (index === request.currentStep) {
      return "current";
    }
    return "upcoming";
  }
  return index < request.currentStep ? "approved" : "upcoming";
}

/** Root query keys invalidated after any leave request mutation that changes lists/balances. */
export function getLeaveMutationInvalidationKeys(): readonly (readonly unknown[])[] {
  return [
    queryKeys.leave.requestsAll,
    queryKeys.leave.balancesAll,
    queryKeys.analytics.dashboard,
  ];
}
