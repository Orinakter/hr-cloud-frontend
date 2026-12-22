import type { AttendanceStatus } from "@/types/api";

export const ATTENDANCE_PAGE_SIZE = 10;
export const ATTENDANCE_DEFAULT_SORT_ORDER = "desc" as const;
export const ATTENDANCE_MAX_RANGE_DAYS = 366;

export const ATTENDANCE_STATUS_VALUES = [
  "PRESENT",
  "LATE",
  "ABSENT",
  "HALF_DAY",
  "ON_LEAVE",
  "HOLIDAY",
] as const satisfies readonly AttendanceStatus[];

export const ATTENDANCE_FILTER_STATUS_VALUES = [
  "",
  "PRESENT",
  "LATE",
  "ABSENT",
  "HALF_DAY",
  "ON_LEAVE",
  "HOLIDAY",
] as const;

export const ATTENDANCE_NON_WORKING_STATUSES = [
  "ABSENT",
  "ON_LEAVE",
  "HOLIDAY",
] as const satisfies readonly AttendanceStatus[];

export const ATTENDANCE_DATE_MODE_VALUES = ["all", "date", "range"] as const;

export type AttendanceDateMode = (typeof ATTENDANCE_DATE_MODE_VALUES)[number];

export function isAttendanceStatus(value: string): value is AttendanceStatus {
  return ATTENDANCE_STATUS_VALUES.some((status) => status === value);
}

export function isAttendanceDateMode(value: string): value is AttendanceDateMode {
  return ATTENDANCE_DATE_MODE_VALUES.some((mode) => mode === value);
}

export function isAttendanceNonWorkingStatus(status: AttendanceStatus): boolean {
  return ATTENDANCE_NON_WORKING_STATUSES.some((value) => value === status);
}

export type AttendanceBadgeVariant = "success" | "warning" | "danger" | "info" | "muted";

export const ATTENDANCE_STATUS_KEYS: Record<AttendanceStatus, string> = {
  PRESENT: "status.present",
  LATE: "status.late",
  ABSENT: "status.absent",
  HALF_DAY: "status.halfDay",
  ON_LEAVE: "status.onLeave",
  HOLIDAY: "status.holiday",
};

export const ATTENDANCE_STATUS_BADGE: Record<AttendanceStatus, AttendanceBadgeVariant> = {
  PRESENT: "success",
  LATE: "warning",
  ABSENT: "danger",
  HALF_DAY: "info",
  ON_LEAVE: "muted",
  HOLIDAY: "info",
};
