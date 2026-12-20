import type { AttendanceStatus, EmploymentStatus, LeaveRequestStatus } from "@/types/api";
import {
  diffInDays,
  formatMonthYear,
  isValidDateValue,
  parseDateValue,
  toDateInputValue,
} from "@/lib/utils/format";

export const ATTENDANCE_STATUS_KEYS: Record<AttendanceStatus, string> = {
  PRESENT: "status.present",
  LATE: "status.late",
  ABSENT: "status.absent",
  HALF_DAY: "status.halfDay",
  ON_LEAVE: "status.onLeave",
  HOLIDAY: "status.holiday",
};

export const EMPLOYMENT_STATUS_KEYS: Record<EmploymentStatus, string> = {
  ACTIVE: "status.active",
  INACTIVE: "status.inactive",
  TERMINATED: "status.terminated",
  ON_LEAVE: "status.onLeave",
};

export const LEAVE_STATUS_KEYS: Record<LeaveRequestStatus, string> = {
  PENDING: "status.pending",
  APPROVED: "status.approved",
  REJECTED: "status.rejected",
  CANCELLED: "status.cancelled",
};

export const MAX_ADVANCED_RANGE_DAYS = 366;

export interface DateRange {
  from: string;
  to: string;
}

/** Default advanced analytics range: the last six calendar months up to today. */
export function defaultAdvancedRange(now: Date = new Date()): DateRange {
  const fromDate = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  return { from: toDateInputValue(fromDate), to: toDateInputValue(now) };
}

const DATE_INPUT_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isStrictDateInput(value: string): boolean {
  if (!DATE_INPUT_PATTERN.test(value) || !isValidDateValue(value)) {
    return false;
  }
  return toDateInputValue(parseDateValue(value)) === value;
}

export type AdvancedRangeError = "invalid" | "order" | "tooLong";

/** Mirrors backend `resolveReportingRange` constraints (inclusive max 366 days). */
export function validateAdvancedRange(from: string, to: string): AdvancedRangeError | null {
  if (!isStrictDateInput(from) || !isStrictDateInput(to)) {
    return "invalid";
  }
  const diff = diffInDays(from, to);
  if (diff < 0) {
    return "order";
  }
  if (diff + 1 > MAX_ADVANCED_RANGE_DAYS) {
    return "tooLong";
  }
  return null;
}

/** Formats a `YYYY-MM` reporting period as a localized month/year label. */
export function formatReportingPeriod(period: string, locale: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(period);
  if (!match) {
    return period;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return period;
  }
  return formatMonthYear(year, month, locale);
}
