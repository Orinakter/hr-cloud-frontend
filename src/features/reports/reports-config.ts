import type { DepartmentListQuery, DesignationListQuery } from "@/lib/api/departments";
import type { HeadcountReportQuery } from "@/lib/api/analytics";
import {
  MAX_ADVANCED_RANGE_DAYS,
  validateAdvancedRange,
  type AdvancedRangeError,
  type DateRange,
} from "@/features/dashboard/dashboard-utils";
import {
  addDaysInputValue,
  isValidDateValue,
  parseDateValue,
  toDateInputValue,
} from "@/lib/utils/format";
import type {
  EmploymentStatus,
  EmploymentType,
  LeaveAnalytics,
  LeaveRequestStatus,
} from "@/types/api";

export const REPORTS_LOOKUP_PAGE_SIZE = 100;

export const REPORTS_DEPARTMENT_OPTIONS_QUERY = {
  page: 1,
  limit: REPORTS_LOOKUP_PAGE_SIZE,
  sortBy: "name",
  sortOrder: "asc",
} as const satisfies DepartmentListQuery;

export const REPORTS_DESIGNATION_OPTIONS_QUERY = {
  page: 1,
  limit: REPORTS_LOOKUP_PAGE_SIZE,
  sortBy: "title",
  sortOrder: "asc",
} as const satisfies DesignationListQuery;

export const REPORT_TAB_VALUES = ["headcount", "attendance", "leave"] as const;

export type ReportTab = (typeof REPORT_TAB_VALUES)[number];

export function isReportTab(value: string): value is ReportTab {
  return (REPORT_TAB_VALUES as readonly string[]).includes(value);
}

export const REPORT_ALL_VALUE = "__all__";

export const REPORT_EMPLOYMENT_STATUS_ORDER = [
  "ACTIVE",
  "INACTIVE",
  "TERMINATED",
  "ON_LEAVE",
] as const satisfies readonly EmploymentStatus[];

export const REPORT_EMPLOYMENT_TYPE_ORDER = [
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERN",
] as const satisfies readonly EmploymentType[];

export const REPORT_LEAVE_STATUS_ORDER = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const satisfies readonly LeaveRequestStatus[];

export const REPORT_LEAVE_STATUS_KEYS = {
  PENDING: "leave.status.pending",
  APPROVED: "leave.status.approved",
  REJECTED: "leave.status.rejected",
  CANCELLED: "leave.status.cancelled",
} as const satisfies Record<LeaveRequestStatus, string>;

export function isReportEmploymentStatus(value: string): value is EmploymentStatus {
  return (REPORT_EMPLOYMENT_STATUS_ORDER as readonly string[]).includes(value);
}

export function isReportEmploymentType(value: string): value is EmploymentType {
  return (REPORT_EMPLOYMENT_TYPE_ORDER as readonly string[]).includes(value);
}

export const REPORT_YEAR_MIN = 2000;
export const REPORT_YEAR_MAX = 2100;

/** Recent balance years offered by the leave report filter (current year first). */
export function buildReportYearOptions(now: Date = new Date()): number[] {
  const currentYear = now.getFullYear();
  return Array.from({ length: 5 }, (_, index) => currentYear - index);
}

export function defaultAsOfDate(now: Date = new Date()): string {
  return toDateInputValue(now);
}

/** Default attendance/leave reporting range: the last 30 calendar days. */
export function defaultReportsRange(now: Date = new Date()): DateRange {
  const today = toDateInputValue(now);
  return { from: addDaysInputValue(today, -29), to: today };
}

const DATE_INPUT_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidReportDate(value: string): boolean {
  if (!DATE_INPUT_PATTERN.test(value) || !isValidDateValue(value)) {
    return false;
  }
  return toDateInputValue(parseDateValue(value)) === value;
}

export type ReportRangeError = AdvancedRangeError;

/** Mirrors backend `resolveReportingRange` constraints (inclusive max 366 days). */
export function validateReportRange(
  from: string,
  to: string,
): ReportRangeError | null {
  return validateAdvancedRange(from, to);
}

export const REPORT_RANGE_ERROR_KEYS = {
  invalid: "filters.errors.invalid",
  order: "filters.errors.order",
  tooLong: "filters.errors.tooLong",
} as const satisfies Record<ReportRangeError, string>;

export const REPORT_MAX_RANGE_DAYS = MAX_ADVANCED_RANGE_DAYS;

export interface HeadcountReportFilters {
  asOf: string;
  departmentId: string;
  designationId: string;
  employmentStatus: string;
}

export function buildHeadcountReportQuery(
  filters: HeadcountReportFilters,
): HeadcountReportQuery {
  const query: HeadcountReportQuery = { asOf: filters.asOf };
  if (filters.departmentId) {
    query.departmentId = filters.departmentId;
  }
  if (filters.designationId) {
    query.designationId = filters.designationId;
  }
  if (isReportEmploymentStatus(filters.employmentStatus)) {
    query.employmentStatus = filters.employmentStatus;
  }
  return query;
}

export interface AttendanceReportFilters {
  from: string;
  to: string;
  departmentId: string;
}

export function buildAttendanceReportQuery(filters: AttendanceReportFilters): {
  from: string;
  to: string;
  departmentId?: string;
} {
  const query: { from: string; to: string; departmentId?: string } = {
    from: filters.from,
    to: filters.to,
  };
  if (filters.departmentId) {
    query.departmentId = filters.departmentId;
  }
  return query;
}

export interface LeaveReportFilters {
  from: string;
  to: string;
  year: number;
  departmentId: string;
}

export function buildLeaveReportQuery(filters: LeaveReportFilters): {
  from: string;
  to: string;
  year: number;
  departmentId?: string;
} {
  const query: { from: string; to: string; year: number; departmentId?: string } = {
    from: filters.from,
    to: filters.to,
    year: filters.year,
  };
  if (filters.departmentId) {
    query.departmentId = filters.departmentId;
  }
  return query;
}

export function getLeaveStatusCount(
  requests: LeaveAnalytics["requests"],
  status: LeaveRequestStatus,
): number {
  switch (status) {
    case "PENDING":
      return requests.pending;
    case "APPROVED":
      return requests.approved;
    case "REJECTED":
      return requests.rejected;
    case "CANCELLED":
      return requests.cancelled;
  }
}

/** Returns a percentage share (0–100) rounded to two decimals. */
export function calculateShare(count: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Number(((count / total) * 100).toFixed(2));
}
