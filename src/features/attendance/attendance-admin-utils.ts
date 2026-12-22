import type {
  AdvancedAnalyticsRange,
  AttendanceListQuery,
  AttendanceSummaryQuery,
} from "@/lib/api/attendance";
import type { DepartmentListQuery } from "@/lib/api/departments";
import type { EmployeeListQuery } from "@/lib/api/employees";
import type { ShiftListQuery } from "@/lib/api/shifts-holidays";
import {
  parseDateValue,
  startOfMonthInputValue,
  toDateInputValue,
} from "@/lib/utils/format";
import type {
  AttendanceRecord,
  AttendanceStatus,
  ManualMarkAttendanceInput,
  SortOrder,
  UpdateAttendanceFormInput,
} from "@/types/api";
import {
  ATTENDANCE_DEFAULT_SORT_ORDER,
  ATTENDANCE_PAGE_SIZE,
  isAttendanceNonWorkingStatus,
  type AttendanceDateMode,
} from "./attendance-config";
import type {
  AttendanceRecordFilterValues,
  AttendanceRecordFormValues,
} from "./attendance-schemas";

export const ATTENDANCE_DEPARTMENT_OPTIONS_QUERY: DepartmentListQuery = {
  page: 1,
  limit: 100,
  sortBy: "name",
  sortOrder: "asc",
};

export const ATTENDANCE_EMPLOYEE_OPTIONS_QUERY: EmployeeListQuery = {
  page: 1,
  limit: 100,
  sortBy: "firstName",
  sortOrder: "asc",
};

export const ATTENDANCE_SHIFT_OPTIONS_QUERY: ShiftListQuery = {
  page: 1,
  limit: 100,
  isActive: true,
  sortBy: "name",
  sortOrder: "asc",
};

export interface AttendanceSummaryFilters {
  from: string;
  to: string;
  departmentId: string;
}

export interface AttendanceRecordFilters {
  dateMode: AttendanceDateMode;
  date: string;
  from: string;
  to: string;
  status: "" | AttendanceStatus;
  departmentId: string;
  employeeId: string;
  sortOrder: SortOrder;
}

/** Default summary/insights period: current month start through today. */
export function defaultAttendanceSummaryFilters(now: Date = new Date()): AttendanceSummaryFilters {
  return {
    from: startOfMonthInputValue(now),
    to: toDateInputValue(now),
    departmentId: "",
  };
}

export const EMPTY_ATTENDANCE_RECORD_FORM_VALUES: AttendanceRecordFilterValues = {
  dateMode: "all",
  date: "",
  from: "",
  to: "",
  status: "",
  departmentId: "",
  employeeId: "",
  sortOrder: ATTENDANCE_DEFAULT_SORT_ORDER,
};

export const EMPTY_ATTENDANCE_RECORD_FILTERS: AttendanceRecordFilters = {
  dateMode: "all",
  date: "",
  from: "",
  to: "",
  status: "",
  departmentId: "",
  employeeId: "",
  sortOrder: ATTENDANCE_DEFAULT_SORT_ORDER,
};

export function normalizeAttendanceRecordFilters(
  values: AttendanceRecordFilterValues,
): AttendanceRecordFilters {
  return {
    dateMode: values.dateMode,
    date: values.dateMode === "date" ? values.date.trim() : "",
    from: values.dateMode === "range" ? values.from.trim() : "",
    to: values.dateMode === "range" ? values.to.trim() : "",
    status: values.status,
    departmentId: values.departmentId.trim(),
    employeeId: values.employeeId.trim(),
    sortOrder: values.sortOrder,
  };
}

export function attendanceRecordFiltersToFormValues(
  filters: AttendanceRecordFilters,
): AttendanceRecordFilterValues {
  return { ...filters };
}

export function hasAttendanceRecordFilters(filters: AttendanceRecordFilters): boolean {
  if (filters.dateMode === "date" && filters.date.trim() !== "") {
    return true;
  }
  if (
    filters.dateMode === "range" &&
    (filters.from.trim() !== "" || filters.to.trim() !== "")
  ) {
    return true;
  }
  return (
    filters.status !== "" ||
    filters.departmentId.trim() !== "" ||
    filters.employeeId.trim() !== ""
  );
}

/** Builds the `/attendance/summary` query from applied summary filters. */
export function buildAttendanceSummaryQuery(
  filters: AttendanceSummaryFilters,
): AttendanceSummaryQuery {
  const from = filters.from.trim();
  const to = filters.to.trim();
  const departmentId = filters.departmentId.trim();
  return {
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(departmentId ? { departmentId } : {}),
  };
}

/** Builds the advanced attendance analytics query from applied summary filters. */
export function buildAttendanceAnalyticsQuery(
  filters: AttendanceSummaryFilters,
): AdvancedAnalyticsRange {
  const from = filters.from.trim();
  const to = filters.to.trim();
  const departmentId = filters.departmentId.trim();
  return {
    from,
    to,
    ...(departmentId ? { departmentId } : {}),
  };
}

/** Builds the admin `/attendance` list query with server-side filters and pagination. */
export function buildAttendanceListQuery(
  page: number,
  filters: AttendanceRecordFilters,
): AttendanceListQuery {
  const query: AttendanceListQuery = {
    page: Math.max(1, Math.trunc(page)),
    limit: ATTENDANCE_PAGE_SIZE,
    sortOrder: filters.sortOrder,
  };
  if (filters.dateMode === "date" && filters.date.trim() !== "") {
    query.date = filters.date.trim();
  }
  if (filters.dateMode === "range") {
    const from = filters.from.trim();
    const to = filters.to.trim();
    if (from) {
      query.from = from;
    }
    if (to) {
      query.to = to;
    }
  }
  if (filters.status !== "") {
    query.status = filters.status;
  }
  const departmentId = filters.departmentId.trim();
  if (departmentId) {
    query.departmentId = departmentId;
  }
  const employeeId = filters.employeeId.trim();
  if (employeeId) {
    query.employeeId = employeeId;
  }
  return query;
}

export function isoToTimeInput(value: string | null | undefined): string {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function combineDateAndTimeToIso(date: string, time: string): string | null {
  if (!time) {
    return null;
  }
  const [hoursText = "0", minutesText = "0"] = time.split(":");
  const hours = Number(hoursText);
  const minutes = Number(minutesText);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return null;
  }
  const parsed = parseDateValue(date);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  parsed.setHours(hours, minutes, 0, 0);
  return parsed.toISOString();
}

export function attendanceRecordToFormValues(
  record?: AttendanceRecord | null,
): AttendanceRecordFormValues {
  if (!record) {
    return {
      employeeId: "",
      date: toDateInputValue(),
      status: "PRESENT",
      shiftId: "",
      checkInTime: "",
      checkOutTime: "",
      notes: "",
    };
  }
  return {
    employeeId: record.employeeId,
    date: record.date,
    status: record.status,
    shiftId: record.shiftId ?? "",
    checkInTime: isoToTimeInput(record.checkInAt),
    checkOutTime: isoToTimeInput(record.checkOutAt),
    notes: record.notes ?? "",
  };
}

export function attendanceFormValuesToMarkInput(
  values: AttendanceRecordFormValues,
): ManualMarkAttendanceInput {
  const nonWorking = isAttendanceNonWorkingStatus(values.status);
  const notes = values.notes.trim();
  return {
    employeeId: values.employeeId.trim(),
    date: values.date.trim(),
    status: values.status,
    checkInAt: nonWorking ? null : combineDateAndTimeToIso(values.date, values.checkInTime),
    checkOutAt: nonWorking ? null : combineDateAndTimeToIso(values.date, values.checkOutTime),
    shiftId: values.shiftId.trim() || null,
    notes: notes || null,
  };
}

export function attendanceFormValuesToUpdateInput(
  values: AttendanceRecordFormValues,
): UpdateAttendanceFormInput {
  const nonWorking = isAttendanceNonWorkingStatus(values.status);
  const notes = values.notes.trim();
  return {
    status: values.status,
    checkInAt: nonWorking ? null : combineDateAndTimeToIso(values.date, values.checkInTime),
    checkOutAt: nonWorking ? null : combineDateAndTimeToIso(values.date, values.checkOutTime),
    shiftId: values.shiftId.trim() || null,
    notes: notes || null,
  };
}

export function attendanceEmployeeOptionLabel(
  employee: Pick<AttendanceRecord["employee"], "fullName" | "employeeCode">,
): string {
  return `${employee.fullName} (${employee.employeeCode})`;
}

export type AttendanceHeatLevel = 0 | 1 | 2 | 3 | 4;

export function attendanceHeatLevel(
  rate: number,
  scheduledRecords: number,
): AttendanceHeatLevel {
  if (scheduledRecords <= 0 || !Number.isFinite(rate) || rate <= 0) {
    return 0;
  }
  if (rate < 25) {
    return 1;
  }
  if (rate < 50) {
    return 2;
  }
  if (rate < 75) {
    return 3;
  }
  return 4;
}
