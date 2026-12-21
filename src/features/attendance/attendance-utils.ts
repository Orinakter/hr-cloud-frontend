import type { MyAttendanceQuery } from "@/lib/api/attendance";
import { ATTENDANCE_DEFAULT_SORT_ORDER, ATTENDANCE_PAGE_SIZE } from "./attendance-config";
import type { AttendanceFilterValues } from "./attendance-schemas";

export const EMPTY_ATTENDANCE_FILTERS: AttendanceFilterValues = { from: "", to: "" };
export const TODAY_ATTENDANCE_LIMIT = 1;

export function normalizeAttendanceFilters(values: AttendanceFilterValues): AttendanceFilterValues {
  return {
    from: values.from.trim(),
    to: values.to.trim(),
  };
}

/** Builds the `/attendance/me` query for the signed-in employee's history table. */
export function buildMyAttendanceQuery(
  page: number,
  filters: AttendanceFilterValues,
): MyAttendanceQuery {
  const normalized = normalizeAttendanceFilters(filters);
  return {
    page: Math.max(1, Math.trunc(page)),
    limit: ATTENDANCE_PAGE_SIZE,
    sortOrder: ATTENDANCE_DEFAULT_SORT_ORDER,
    ...(normalized.from ? { from: normalized.from } : {}),
    ...(normalized.to ? { to: normalized.to } : {}),
  };
}

/** Builds the `/attendance/me` query that resolves today's record for check-in/out state. */
export function buildTodayAttendanceQuery(today: string): MyAttendanceQuery {
  return {
    page: 1,
    limit: TODAY_ATTENDANCE_LIMIT,
    from: today,
    to: today,
    sortOrder: ATTENDANCE_DEFAULT_SORT_ORDER,
  };
}
