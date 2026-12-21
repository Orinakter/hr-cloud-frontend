import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  ATTENDANCE_DEFAULT_SORT_ORDER,
  ATTENDANCE_PAGE_SIZE,
  ATTENDANCE_STATUS_BADGE,
  ATTENDANCE_STATUS_KEYS,
} from "@/features/attendance/attendance-config";
import {
  isAttendanceStateConflictError,
  isEmployeeProfileRequiredError,
  resolveAttendanceError,
} from "@/features/attendance/attendance-errors";
import { createAttendanceFilterSchema } from "@/features/attendance/attendance-schemas";
import {
  EMPTY_ATTENDANCE_FILTERS,
  TODAY_ATTENDANCE_LIMIT,
  buildMyAttendanceQuery,
  buildTodayAttendanceQuery,
  normalizeAttendanceFilters,
} from "@/features/attendance/attendance-utils";
import { ApiError, NetworkError } from "@/lib/api/errors";
import type { AttendanceStatus } from "@/types/api";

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

describe("attendance config", () => {
  it("defines pagination defaults and status labels for every status", () => {
    const statuses: AttendanceStatus[] = [
      "PRESENT",
      "LATE",
      "ABSENT",
      "HALF_DAY",
      "ON_LEAVE",
      "HOLIDAY",
    ];
    expect(ATTENDANCE_PAGE_SIZE).toBe(10);
    expect(ATTENDANCE_DEFAULT_SORT_ORDER).toBe("desc");
    expect(TODAY_ATTENDANCE_LIMIT).toBe(1);
    for (const status of statuses) {
      const key = ATTENDANCE_STATUS_KEYS[status];
      expect(key.startsWith("status.")).toBe(true);
      const statusName = key.slice("status.".length);
      expect(
        Object.prototype.hasOwnProperty.call(enMessages.attendance.status, statusName),
      ).toBe(true);
      expect(["success", "warning", "danger", "info", "muted"]).toContain(
        ATTENDANCE_STATUS_BADGE[status],
      );
    }
  });
});

describe("attendance filter schema", () => {
  const schema = createAttendanceFilterSchema(t);

  it("accepts empty and ordered date ranges", () => {
    expect(schema.safeParse({ from: "", to: "" }).success).toBe(true);
    expect(schema.safeParse({ from: "2026-01-01", to: "" }).success).toBe(true);
    expect(schema.safeParse({ from: "", to: "2026-01-31" }).success).toBe(true);
    expect(schema.safeParse({ from: "2026-01-15", to: "2026-01-15" }).success).toBe(true);
    const parsed = schema.parse({ from: " 2026-01-01 ", to: " 2026-01-31 " });
    expect(parsed).toEqual({ from: "2026-01-01", to: "2026-01-31" });
  });

  it("rejects dates after the end date with a localized error on the end field", () => {
    const result = schema.safeParse({ from: "2026-02-01", to: "2026-01-31" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["to"]);
      expect(result.error.issues[0]?.message).toBe(
        enMessages.attendance.validation.fromAfterTo,
      );
    }
  });

  it("rejects malformed or impossible dates", () => {
    for (const value of ["2026-13-01", "2026-02-30", "15-01-2026", "not-a-date"]) {
      const result = schema.safeParse({ from: value, to: "" });
      expect(result.success, value).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe(
          enMessages.attendance.validation.invalidDate,
        );
      }
    }
  });
});

describe("attendance query helpers", () => {
  it("normalizes filter whitespace without mutating the input", () => {
    const source = { from: " 2026-01-01 ", to: " 2026-01-31 " };
    expect(normalizeAttendanceFilters(source)).toEqual({
      from: "2026-01-01",
      to: "2026-01-31",
    });
    expect(source).toEqual({ from: " 2026-01-01 ", to: " 2026-01-31 " });
  });

  it("builds history queries with only active date filters", () => {
    expect(buildMyAttendanceQuery(1, EMPTY_ATTENDANCE_FILTERS)).toEqual({
      page: 1,
      limit: 10,
      sortOrder: "desc",
    });
    expect(buildMyAttendanceQuery(3, { from: "  ", to: " 2026-01-31 " })).toEqual({
      page: 3,
      limit: 10,
      sortOrder: "desc",
      to: "2026-01-31",
    });
    expect(buildMyAttendanceQuery(0, { from: "2026-01-01", to: "2026-01-31" })).toEqual({
      page: 1,
      limit: 10,
      sortOrder: "desc",
      from: "2026-01-01",
      to: "2026-01-31",
    });
  });

  it("builds the single-record today query", () => {
    expect(buildTodayAttendanceQuery("2026-03-15")).toEqual({
      page: 1,
      limit: 1,
      from: "2026-03-15",
      to: "2026-03-15",
      sortOrder: "desc",
    });
  });
});

describe("attendance error resolution", () => {
  it("localizes check-in and check-out backend codes", () => {
    const checkedIn = new ApiError({
      status: 409,
      code: "ATTENDANCE_ALREADY_CHECKED_IN",
      message: "Attendance already checked in",
    });
    expect(resolveAttendanceError(checkedIn, t)).toBe(
      enMessages.attendance.errors.codes.ATTENDANCE_ALREADY_CHECKED_IN,
    );
    expect(resolveAttendanceError(checkedIn, tBn)).toBe(
      bnMessages.attendance.errors.codes.ATTENDANCE_ALREADY_CHECKED_IN,
    );
    expect(resolveAttendanceError(checkedIn, tHi)).toBe(
      hiMessages.attendance.errors.codes.ATTENDANCE_ALREADY_CHECKED_IN,
    );

    const checkedOut = new ApiError({
      status: 409,
      code: "ATTENDANCE_ALREADY_CHECKED_OUT",
      message: "Attendance already checked out",
    });
    expect(resolveAttendanceError(checkedOut, t)).toBe(
      enMessages.attendance.errors.codes.ATTENDANCE_ALREADY_CHECKED_OUT,
    );

    const notCheckedIn = new ApiError({
      status: 404,
      code: "ATTENDANCE_NOT_CHECKED_IN",
      message: "No check-in found",
    });
    expect(resolveAttendanceError(notCheckedIn, t)).toBe(
      enMessages.attendance.errors.codes.ATTENDANCE_NOT_CHECKED_IN,
    );
  });

  it("localizes profile and feature errors", () => {
    expect(
      resolveAttendanceError(
        new ApiError({
          status: 400,
          code: "EMPLOYEE_PROFILE_REQUIRED",
          message: "Employee profile required",
        }),
        t,
      ),
    ).toBe(enMessages.attendance.errors.codes.EMPLOYEE_PROFILE_REQUIRED);
    expect(
      resolveAttendanceError(
        new ApiError({
          status: 403,
          code: "FEATURE_NOT_AVAILABLE",
          message: "Feature unavailable",
        }),
        t,
      ),
    ).toBe(enMessages.attendance.errors.codes.FEATURE_NOT_AVAILABLE);
  });

  it("handles network, unknown and unmapped backend errors", () => {
    expect(resolveAttendanceError(new NetworkError(), t)).toBe(
      enMessages.attendance.errors.network,
    );
    expect(resolveAttendanceError(new Error("boom"), t)).toBe(
      enMessages.attendance.errors.generic,
    );
    expect(
      resolveAttendanceError(
        new ApiError({
          status: 400,
          code: "NEW_ATTENDANCE_CODE",
          message: "Backend detail message",
        }),
        t,
      ),
    ).toBe("Backend detail message");
  });

  it("classifies profile-required and state-conflict errors", () => {
    const profileError = new ApiError({
      status: 400,
      code: "EMPLOYEE_PROFILE_REQUIRED",
      message: "Employee profile required",
    });
    expect(isEmployeeProfileRequiredError(profileError)).toBe(true);
    expect(isEmployeeProfileRequiredError(new NetworkError())).toBe(false);

    for (const code of [
      "ATTENDANCE_ALREADY_CHECKED_IN",
      "ATTENDANCE_ALREADY_CHECKED_OUT",
      "ATTENDANCE_NOT_CHECKED_IN",
    ]) {
      expect(
        isAttendanceStateConflictError(
          new ApiError({ status: 409, code, message: "Conflict" }),
        ),
      ).toBe(true);
    }
    expect(
      isAttendanceStateConflictError(
        new ApiError({ status: 403, code: "FORBIDDEN", message: "Forbidden" }),
      ),
    ).toBe(false);
    expect(isAttendanceStateConflictError(new Error("boom"))).toBe(false);
  });
});
