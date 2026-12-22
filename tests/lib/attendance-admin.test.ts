import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  ATTENDANCE_MAX_RANGE_DAYS,
  ATTENDANCE_STATUS_VALUES,
  isAttendanceDateMode,
  isAttendanceNonWorkingStatus,
  isAttendanceStatus,
} from "@/features/attendance/attendance-config";
import {
  EMPTY_ATTENDANCE_RECORD_FILTERS,
  EMPTY_ATTENDANCE_RECORD_FORM_VALUES,
  attendanceFormValuesToMarkInput,
  attendanceFormValuesToUpdateInput,
  attendanceHeatLevel,
  attendanceRecordFiltersToFormValues,
  attendanceRecordToFormValues,
  buildAttendanceAnalyticsQuery,
  buildAttendanceListQuery,
  buildAttendanceSummaryQuery,
  combineDateAndTimeToIso,
  defaultAttendanceSummaryFilters,
  hasAttendanceRecordFilters,
  isoToTimeInput,
  normalizeAttendanceRecordFilters,
} from "@/features/attendance/attendance-admin-utils";
import { resolveAttendanceError } from "@/features/attendance/attendance-errors";
import {
  createAttendanceRecordFilterSchema,
  createAttendanceRecordFormSchema,
  createAttendanceSummaryFilterSchema,
} from "@/features/attendance/attendance-schemas";
import { ApiError } from "@/lib/api/errors";
import type { AttendanceRecord } from "@/types/api";

const t = createTranslator<Record<string, unknown>, "attendance">({
  locale: "en",
  messages: enMessages,
  namespace: "attendance",
});

const tBn = createTranslator<Record<string, unknown>, "attendance">({
  locale: "bn",
  messages: bnMessages,
  namespace: "attendance",
});

const tHi = createTranslator<Record<string, unknown>, "attendance">({
  locale: "hi",
  messages: hiMessages,
  namespace: "attendance",
});

function makeRecord(overrides: Partial<AttendanceRecord> = {}): AttendanceRecord {
  const date = overrides.date ?? "2026-01-12";
  return {
    id: "att-1",
    employeeId: "emp-1",
    employee: {
      id: "emp-1",
      employeeCode: "EMP-001",
      firstName: "Ayesha",
      lastName: "Rahman",
      fullName: "Ayesha Rahman",
      departmentId: "dep-1",
      department: { id: "dep-1", name: "Engineering" },
    },
    date,
    shiftId: "shift-1",
    shift: {
      id: "shift-1",
      name: "Morning Shift",
      startTime: "09:00",
      endTime: "17:30",
    },
    checkInAt: new Date(2026, 0, 12, 9, 0).toISOString(),
    checkOutAt: new Date(2026, 0, 12, 17, 30).toISOString(),
    status: "PRESENT",
    workedMinutes: 480,
    lateMinutes: 0,
    notes: "Original note",
    markedByUserId: "user-1",
    markedBy: { id: "user-1", name: "Ayesha Rahman", email: "ayesha@example.com" },
    createdAt: `${date}T09:00:00.000Z`,
    updatedAt: `${date}T17:30:00.000Z`,
    ...overrides,
  };
}

describe("attendance admin config guards", () => {
  it("recognizes valid statuses, date modes and non-working statuses", () => {
    for (const status of ATTENDANCE_STATUS_VALUES) {
      expect(isAttendanceStatus(status)).toBe(true);
      expect(isAttendanceNonWorkingStatus(status)).toBe(
        status === "ABSENT" || status === "ON_LEAVE" || status === "HOLIDAY",
      );
    }
    expect(isAttendanceStatus("UNKNOWN")).toBe(false);
    expect(isAttendanceDateMode("date")).toBe(true);
    expect(isAttendanceDateMode("range")).toBe(true);
    expect(isAttendanceDateMode("all")).toBe(true);
    expect(isAttendanceDateMode("week")).toBe(false);
  });
});

describe("attendance admin query helpers", () => {
  it("defaults the summary range to the current month through today", () => {
    expect(defaultAttendanceSummaryFilters(new Date(2026, 2, 15))).toEqual({
      from: "2026-03-01",
      to: "2026-03-15",
      departmentId: "",
    });
  });

  it("builds summary and analytics queries with only active filters", () => {
    expect(
      buildAttendanceSummaryQuery({ from: "2026-01-01", to: "2026-01-31", departmentId: "" }),
    ).toEqual({ from: "2026-01-01", to: "2026-01-31" });
    expect(
      buildAttendanceSummaryQuery({
        from: " 2026-01-01 ",
        to: " 2026-01-31 ",
        departmentId: " dep-1 ",
      }),
    ).toEqual({ from: "2026-01-01", to: "2026-01-31", departmentId: "dep-1" });
    expect(
      buildAttendanceAnalyticsQuery({
        from: "2026-01-01",
        to: "2026-01-31",
        departmentId: "dep-2",
      }),
    ).toEqual({ from: "2026-01-01", to: "2026-01-31", departmentId: "dep-2" });
  });

  it("builds list queries for single date and range modes", () => {
    expect(buildAttendanceListQuery(0, EMPTY_ATTENDANCE_RECORD_FILTERS)).toEqual({
      page: 1,
      limit: 10,
      sortOrder: "desc",
    });
    expect(
      buildAttendanceListQuery(3, {
        ...EMPTY_ATTENDANCE_RECORD_FILTERS,
        dateMode: "date",
        date: " 2026-01-12 ",
        from: "2026-01-01",
        to: "2026-01-31",
        status: "LATE",
        departmentId: "dep-1",
        employeeId: "emp-1",
        sortOrder: "asc",
      }),
    ).toEqual({
      page: 3,
      limit: 10,
      sortOrder: "asc",
      date: "2026-01-12",
      status: "LATE",
      departmentId: "dep-1",
      employeeId: "emp-1",
    });
    expect(
      buildAttendanceListQuery(1, {
        ...EMPTY_ATTENDANCE_RECORD_FILTERS,
        dateMode: "range",
        from: "2026-01-01",
        to: "2026-01-31",
      }),
    ).toEqual({
      page: 1,
      limit: 10,
      sortOrder: "desc",
      from: "2026-01-01",
      to: "2026-01-31",
    });
  });

  it("normalizes filters and detects active filters", () => {
    const normalized = normalizeAttendanceRecordFilters({
      ...EMPTY_ATTENDANCE_RECORD_FORM_VALUES,
      dateMode: "date",
      date: " 2026-01-12 ",
      from: "2026-01-01",
      to: "2026-01-31",
      departmentId: " dep-1 ",
      employeeId: " emp-1 ",
    });
    expect(normalized).toEqual({
      ...EMPTY_ATTENDANCE_RECORD_FILTERS,
      dateMode: "date",
      date: "2026-01-12",
      departmentId: "dep-1",
      employeeId: "emp-1",
    });
    expect(hasAttendanceRecordFilters(EMPTY_ATTENDANCE_RECORD_FILTERS)).toBe(false);
    expect(
      hasAttendanceRecordFilters({
        ...EMPTY_ATTENDANCE_RECORD_FILTERS,
        dateMode: "date",
        date: "2026-01-12",
      }),
    ).toBe(true);
    expect(
      hasAttendanceRecordFilters({
        ...EMPTY_ATTENDANCE_RECORD_FILTERS,
        status: "PRESENT",
      }),
    ).toBe(true);
    expect(
      attendanceRecordFiltersToFormValues(EMPTY_ATTENDANCE_RECORD_FILTERS),
    ).toEqual(EMPTY_ATTENDANCE_RECORD_FORM_VALUES);
  });
});

describe("attendance admin schemas", () => {
  const summarySchema = createAttendanceSummaryFilterSchema(t);
  const recordFilterSchema = createAttendanceRecordFilterSchema(t);
  const formSchema = createAttendanceRecordFormSchema(t);

  it("validates the summary range including the 366-day limit", () => {
    expect(
      summarySchema.safeParse({
        from: "2026-01-01",
        to: "2026-01-31",
        departmentId: "",
      }).success,
    ).toBe(true);
    const ordered = summarySchema.safeParse({
      from: "2026-02-01",
      to: "2026-01-31",
      departmentId: "",
    });
    expect(ordered.success).toBe(false);
    if (!ordered.success) {
      expect(ordered.error.issues[0]?.path).toEqual(["to"]);
      expect(ordered.error.issues[0]?.message).toBe(
        enMessages.attendance.validation.fromAfterTo,
      );
    }
    const tooLong = summarySchema.safeParse({
      from: "2025-01-01",
      to: "2026-01-03",
      departmentId: "",
    });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.message).toBe(
        enMessages.attendance.validation.rangeTooLong.replace(
          "{days}",
          String(ATTENDANCE_MAX_RANGE_DAYS),
        ),
      );
    }
    expect(
      summarySchema.safeParse({ from: "", to: "2026-01-31", departmentId: "" }).success,
    ).toBe(false);
  });

  it("validates record filters for date mode and range order", () => {
    expect(
      recordFilterSchema.safeParse({
        ...EMPTY_ATTENDANCE_RECORD_FORM_VALUES,
        dateMode: "date",
        date: "",
      }).success,
    ).toBe(false);
    const range = recordFilterSchema.safeParse({
      ...EMPTY_ATTENDANCE_RECORD_FORM_VALUES,
      dateMode: "range",
      from: "2026-02-01",
      to: "2026-01-01",
    });
    expect(range.success).toBe(false);
    if (!range.success) {
      expect(range.error.issues[0]?.message).toBe(
        enMessages.attendance.validation.fromAfterTo,
      );
    }
    expect(
      recordFilterSchema.safeParse({
        ...EMPTY_ATTENDANCE_RECORD_FORM_VALUES,
        dateMode: "range",
        from: "2026-01-01",
        to: "2026-01-31",
        status: "LATE",
        departmentId: "dep-1",
        employeeId: "emp-1",
        sortOrder: "asc",
      }).success,
    ).toBe(true);
  });

  it("validates the manual mark form including time constraints", () => {
    const baseForm = {
      employeeId: "",
      date: "",
      status: "PRESENT" as const,
      shiftId: "",
      checkInTime: "",
      checkOutTime: "",
      notes: "",
    };
    expect(
      formSchema.safeParse({
        ...baseForm,
        employeeId: "emp-1",
        date: "2026-01-12",
      }).success,
    ).toBe(true);
    expect(
      formSchema.safeParse({
        ...baseForm,
        employeeId: "",
        date: "2026-01-12",
      }).success,
    ).toBe(false);
    const checkoutOnly = formSchema.safeParse({
      ...baseForm,
      employeeId: "emp-1",
      date: "2026-01-12",
      checkOutTime: "17:00",
    });
    expect(checkoutOnly.success).toBe(false);
    if (!checkoutOnly.success) {
      expect(checkoutOnly.error.issues[0]?.message).toBe(
        enMessages.attendance.validation.checkOutRequiresCheckIn,
      );
    }
    const reversed = formSchema.safeParse({
      ...baseForm,
      employeeId: "emp-1",
      date: "2026-01-12",
      checkInTime: "18:00",
      checkOutTime: "17:00",
    });
    expect(reversed.success).toBe(false);
    if (!reversed.success) {
      expect(reversed.error.issues[0]?.message).toBe(
        enMessages.attendance.validation.checkOutBeforeCheckIn,
      );
    }
    expect(
      formSchema.safeParse({
        ...baseForm,
        employeeId: "emp-1",
        date: "2026-01-12",
        status: "ABSENT",
        checkOutTime: "17:00",
      }).success,
    ).toBe(true);
    expect(
      formSchema.safeParse({
        ...baseForm,
        employeeId: "emp-1",
        date: "2026-01-12",
        notes: "x".repeat(501),
      }).success,
    ).toBe(false);
  });
});

describe("attendance form conversions", () => {
  it("round-trips local times and dates", () => {
    const record = makeRecord();
    expect(isoToTimeInput(record.checkInAt)).toBe("09:00");
    expect(isoToTimeInput(record.checkOutAt)).toBe("17:30");
    expect(isoToTimeInput(null)).toBe("");

    const values = attendanceRecordToFormValues(record);
    expect(values).toEqual({
      employeeId: "emp-1",
      date: "2026-01-12",
      status: "PRESENT",
      shiftId: "shift-1",
      checkInTime: "09:00",
      checkOutTime: "17:30",
      notes: "Original note",
    });

    const created = attendanceRecordToFormValues(null);
    expect(created.employeeId).toBe("");
    expect(created.status).toBe("PRESENT");
    expect(created.checkInTime).toBe("");

    const iso = combineDateAndTimeToIso("2026-01-12", "09:15");
    expect(iso).not.toBeNull();
    expect(isoToTimeInput(iso)).toBe("09:15");
    expect(combineDateAndTimeToIso("2026-01-12", "")).toBeNull();
  });

  it("maps form values to mark and update payloads", () => {
    const mark = attendanceFormValuesToMarkInput({
      employeeId: " emp-1 ",
      date: "2026-01-12",
      status: "PRESENT",
      shiftId: " shift-1 ",
      checkInTime: "09:00",
      checkOutTime: "17:30",
      notes: "  Note  ",
    });
    expect(mark).toEqual({
      employeeId: "emp-1",
      date: "2026-01-12",
      status: "PRESENT",
      checkInAt: combineDateAndTimeToIso("2026-01-12", "09:00"),
      checkOutAt: combineDateAndTimeToIso("2026-01-12", "17:30"),
      shiftId: "shift-1",
      notes: "Note",
    });

    const nonWorking = attendanceFormValuesToUpdateInput({
      employeeId: "emp-1",
      date: "2026-01-12",
      status: "ON_LEAVE",
      shiftId: "",
      checkInTime: "09:00",
      checkOutTime: "17:30",
      notes: "   ",
    });
    expect(nonWorking).toEqual({
      status: "ON_LEAVE",
      checkInAt: null,
      checkOutAt: null,
      shiftId: null,
      notes: null,
    });
  });

  it("computes heatmap levels from attendance rates", () => {
    expect(attendanceHeatLevel(100, 0)).toBe(0);
    expect(attendanceHeatLevel(0, 5)).toBe(0);
    expect(attendanceHeatLevel(10, 5)).toBe(1);
    expect(attendanceHeatLevel(30, 5)).toBe(2);
    expect(attendanceHeatLevel(60, 5)).toBe(3);
    expect(attendanceHeatLevel(90, 5)).toBe(4);
  });
});

describe("attendance admin error localization", () => {
  it("localizes date range and shift codes in all locales", () => {
    const dateRange = new ApiError({
      status: 400,
      code: "ATTENDANCE_INVALID_DATE_RANGE",
      message: "Invalid range",
    });
    expect(resolveAttendanceError(dateRange, t)).toBe(
      enMessages.attendance.errors.codes.ATTENDANCE_INVALID_DATE_RANGE,
    );
    expect(resolveAttendanceError(dateRange, tBn)).toBe(
      bnMessages.attendance.errors.codes.ATTENDANCE_INVALID_DATE_RANGE,
    );
    expect(resolveAttendanceError(dateRange, tHi)).toBe(
      hiMessages.attendance.errors.codes.ATTENDANCE_INVALID_DATE_RANGE,
    );

    const shift = new ApiError({
      status: 404,
      code: "SHIFT_NOT_FOUND",
      message: "Shift not found",
    });
    expect(resolveAttendanceError(shift, t)).toBe(
      enMessages.attendance.errors.codes.SHIFT_NOT_FOUND,
    );
    expect(resolveAttendanceError(shift, tBn)).toBe(
      bnMessages.attendance.errors.codes.SHIFT_NOT_FOUND,
    );
    expect(resolveAttendanceError(shift, tHi)).toBe(
      hiMessages.attendance.errors.codes.SHIFT_NOT_FOUND,
    );
  });
});
