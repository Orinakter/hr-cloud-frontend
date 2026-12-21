import type { AttendanceStatus } from "@/types/api";

export const ATTENDANCE_PAGE_SIZE = 10;
export const ATTENDANCE_DEFAULT_SORT_ORDER = "desc" as const;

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
