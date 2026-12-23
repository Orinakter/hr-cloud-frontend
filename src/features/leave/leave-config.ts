import type { LeaveRequestStatus, SortOrder, WorkflowRole } from "@/types/api";

export const LEAVE_PAGE_SIZE = 10;
export const LEAVE_DEFAULT_SORT_ORDER: SortOrder = "desc";
export const LEAVE_REASON_MAX_LENGTH = 1000;
export const LEAVE_REVIEW_NOTE_MAX_LENGTH = 1000;
export const LEAVE_MAX_RANGE_DAYS = 366;
export const LEAVE_BALANCE_PAST_YEARS = 2;
export const LEAVE_BALANCE_FUTURE_YEARS = 1;

export const LEAVE_STATUS_VALUES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const satisfies readonly LeaveRequestStatus[];

export const LEAVE_STATUS_FILTER_VALUES = [
  "all",
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const;

export type LeaveStatusFilter = (typeof LEAVE_STATUS_FILTER_VALUES)[number];

export function isLeaveStatusFilter(value: string): value is LeaveStatusFilter {
  return (LEAVE_STATUS_FILTER_VALUES as readonly string[]).includes(value);
}

export const LEAVE_STATUS_KEYS: Record<LeaveRequestStatus, string> = {
  PENDING: "status.PENDING",
  APPROVED: "status.APPROVED",
  REJECTED: "status.REJECTED",
  CANCELLED: "status.CANCELLED",
};

export type LeaveStatusBadgeVariant = "warning" | "success" | "danger" | "muted";

export const LEAVE_STATUS_BADGE: Record<LeaveRequestStatus, LeaveStatusBadgeVariant> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
  CANCELLED: "muted",
};

export const LEAVE_REQUEST_SORT_BY_VALUES = [
  "createdAt",
  "startDate",
  "updatedAt",
] as const;

export type LeaveRequestSortBy = (typeof LEAVE_REQUEST_SORT_BY_VALUES)[number];

export function isLeaveRequestSortBy(value: string): value is LeaveRequestSortBy {
  return (LEAVE_REQUEST_SORT_BY_VALUES as readonly string[]).includes(value);
}

export const LEAVE_REQUEST_SORT_KEYS: Record<LeaveRequestSortBy, string> = {
  createdAt: "sort.createdAt",
  startDate: "sort.startDate",
  updatedAt: "sort.updatedAt",
};

export const WORKFLOW_ROLE_KEYS: Record<WorkflowRole, string> = {
  DEPARTMENT_MANAGER: "detail.workflowRole.DEPARTMENT_MANAGER",
  HR_MANAGER: "detail.workflowRole.HR_MANAGER",
  COMPANY_ADMIN: "detail.workflowRole.COMPANY_ADMIN",
};

export type LeaveWorkflowStepState = "approved" | "current" | "rejected" | "upcoming";

export const LEAVE_STEP_STATE_KEYS: Record<LeaveWorkflowStepState, string> = {
  approved: "detail.workflow.stepState.approved",
  current: "detail.workflow.stepState.current",
  rejected: "detail.workflow.stepState.rejected",
  upcoming: "detail.workflow.stepState.upcoming",
};

export const LEAVE_STEP_STATE_BADGE: Record<
  LeaveWorkflowStepState,
  "success" | "warning" | "danger" | "muted"
> = {
  approved: "success",
  current: "warning",
  rejected: "danger",
  upcoming: "muted",
};

export function getLeaveBalanceYears(reference: Date = new Date()): number[] {
  const currentYear = reference.getFullYear();
  const years: number[] = [];
  for (
    let year = currentYear + LEAVE_BALANCE_FUTURE_YEARS;
    year >= currentYear - LEAVE_BALANCE_PAST_YEARS;
    year -= 1
  ) {
    years.push(year);
  }
  return years;
}
