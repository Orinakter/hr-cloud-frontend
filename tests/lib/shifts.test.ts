import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  SHIFT_ACTIVE_FILTER_KEYS,
  SHIFT_ACTIVE_FILTER_VALUES,
  SHIFT_BREAK_MAX_MINUTES,
  SHIFT_DEFAULT_WORKING_DAYS,
  SHIFT_GRACE_MAX_MINUTES,
  SHIFT_PAGE_SIZE,
  SHIFT_SORT_BY_VALUES,
  SHIFT_SORT_KEYS,
  TIME_OF_DAY_PATTERN,
  isShiftActiveFilter,
  isShiftSortBy,
} from "@/features/shifts/shift-config";
import { resolveShiftError } from "@/features/shifts/shift-errors";
import { createShiftSchema } from "@/features/shifts/shift-schemas";
import {
  formValuesToShiftInput,
  formValuesToUpdateShiftInput,
  normalizeWorkingDays,
  shiftToFormValues,
} from "@/features/shifts/shift-utils";
import { ApiError, NetworkError } from "@/lib/api/errors";
import type { Shift } from "@/types/api";

const t = createTranslator<Record<string, unknown>, "shifts">({
  locale: "en",
  messages: enMessages,
  namespace: "shifts",
});

const tBn = createTranslator<Record<string, unknown>, "shifts">({
  locale: "bn",
  messages: bnMessages,
  namespace: "shifts",
});

const tHi = createTranslator<Record<string, unknown>, "shifts">({
  locale: "hi",
  messages: hiMessages,
  namespace: "shifts",
});

const shiftFixture: Shift = {
  id: "shift-1",
  name: "Day Shift",
  startTime: "09:00",
  endTime: "17:30",
  breakMinutes: 30,
  graceMinutes: 10,
  workingDays: [1, 2, 3, 4, 5],
  isActive: true,
  employeeCount: 12,
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2026-01-10T10:00:00.000Z",
};

describe("shift config", () => {
  it("defines page size, sort values and active filters", () => {
    expect(SHIFT_PAGE_SIZE).toBe(10);
    expect(SHIFT_SORT_BY_VALUES).toEqual(["name", "createdAt", "updatedAt"]);
    expect(SHIFT_SORT_KEYS).toEqual({
      name: "directory.sort.name",
      createdAt: "directory.sort.createdAt",
      updatedAt: "directory.sort.updatedAt",
    });
    expect(SHIFT_ACTIVE_FILTER_VALUES).toEqual(["all", "active", "inactive"]);
    expect(SHIFT_ACTIVE_FILTER_KEYS).toEqual({
      all: "directory.statusAll",
      active: "directory.statusActive",
      inactive: "directory.statusInactive",
    });
    expect(SHIFT_BREAK_MAX_MINUTES).toBe(240);
    expect(SHIFT_GRACE_MAX_MINUTES).toBe(120);
    expect(SHIFT_DEFAULT_WORKING_DAYS).toEqual([1, 2, 3, 4, 5]);
  });

  it("narrows supported sort fields and active filters", () => {
    expect(isShiftSortBy("name")).toBe(true);
    expect(isShiftSortBy("createdAt")).toBe(true);
    expect(isShiftSortBy("updatedAt")).toBe(true);
    expect(isShiftSortBy("employeeCount")).toBe(false);
    expect(isShiftSortBy("")).toBe(false);

    expect(isShiftActiveFilter("all")).toBe(true);
    expect(isShiftActiveFilter("active")).toBe(true);
    expect(isShiftActiveFilter("inactive")).toBe(true);
    expect(isShiftActiveFilter("true")).toBe(false);
  });

  it("validates 24-hour HH:mm times", () => {
    expect(TIME_OF_DAY_PATTERN.test("09:00")).toBe(true);
    expect(TIME_OF_DAY_PATTERN.test("23:59")).toBe(true);
    expect(TIME_OF_DAY_PATTERN.test("00:00")).toBe(true);
    expect(TIME_OF_DAY_PATTERN.test("9:00")).toBe(false);
    expect(TIME_OF_DAY_PATTERN.test("24:00")).toBe(false);
    expect(TIME_OF_DAY_PATTERN.test("12:60")).toBe(false);
  });
});

describe("shift schemas", () => {
  const schema = createShiftSchema(t);

  const validValues = {
    name: "  Day Shift  ",
    startTime: "09:00",
    endTime: "17:30",
    breakMinutes: "30",
    graceMinutes: "10",
    workingDays: [1, 2, 3, 4, 5],
    isActive: true,
  };

  it("accepts valid shift input including boundary minute values", () => {
    expect(schema.safeParse(validValues).success).toBe(true);
    expect(
      schema.safeParse({
        ...validValues,
        breakMinutes: "240",
        graceMinutes: "120",
        workingDays: [0, 6],
        isActive: false,
      }).success,
    ).toBe(true);
    expect(
      schema.safeParse({
        ...validValues,
        breakMinutes: "0",
        graceMinutes: "0",
        workingDays: [0, 1, 2, 3, 4, 5, 6],
      }).success,
    ).toBe(true);
  });

  it("rejects missing, short and long names", () => {
    const required = schema.safeParse({ ...validValues, name: "   " });
    expect(required.success).toBe(false);
    if (!required.success) {
      expect(required.error.issues[0]?.path).toEqual(["name"]);
      expect(required.error.issues[0]?.message).toBe(
        enMessages.shifts.validation.nameRequired,
      );
    }

    const short = schema.safeParse({ ...validValues, name: "A" });
    expect(short.success).toBe(false);
    if (!short.success) {
      expect(short.error.issues[0]?.message).toBe(
        enMessages.shifts.validation.nameTooShort,
      );
    }

    const tooLong = schema.safeParse({ ...validValues, name: "x".repeat(101) });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.message).toBe(
        enMessages.shifts.validation.nameTooLong,
      );
    }
  });

  it("rejects missing or malformed times", () => {
    const missingStart = schema.safeParse({ ...validValues, startTime: "  " });
    expect(missingStart.success).toBe(false);
    if (!missingStart.success) {
      expect(missingStart.error.issues[0]?.message).toBe(
        enMessages.shifts.validation.startTimeRequired,
      );
    }

    const invalidStart = schema.safeParse({ ...validValues, startTime: "9:00" });
    expect(invalidStart.success).toBe(false);
    if (!invalidStart.success) {
      expect(invalidStart.error.issues[0]?.message).toBe(
        enMessages.shifts.validation.startTimeInvalid,
      );
    }

    const missingEnd = schema.safeParse({ ...validValues, endTime: "" });
    expect(missingEnd.success).toBe(false);
    if (!missingEnd.success) {
      expect(missingEnd.error.issues[0]?.message).toBe(
        enMessages.shifts.validation.endTimeRequired,
      );
    }

    const invalidEnd = schema.safeParse({ ...validValues, endTime: "24:00" });
    expect(invalidEnd.success).toBe(false);
    if (!invalidEnd.success) {
      expect(invalidEnd.error.issues[0]?.message).toBe(
        enMessages.shifts.validation.endTimeInvalid,
      );
    }
  });

  it("rejects non-integer and out-of-range break and grace minutes", () => {
    const breakMessage = enMessages.shifts.validation.breakMinutesInvalid
      .replace("{min}", "0")
      .replace("{max}", "240");
    for (const breakMinutes of ["", "-1", "1.5", "abc", "241"]) {
      const result = schema.safeParse({ ...validValues, breakMinutes });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual(["breakMinutes"]);
        expect(result.error.issues[0]?.message).toBe(breakMessage);
      }
    }

    const graceMessage = enMessages.shifts.validation.graceMinutesInvalid
      .replace("{min}", "0")
      .replace("{max}", "120");
    for (const graceMinutes of ["", "-5", "2.5", "abc", "121"]) {
      const result = schema.safeParse({ ...validValues, graceMinutes });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual(["graceMinutes"]);
        expect(result.error.issues[0]?.message).toBe(graceMessage);
      }
    }
  });

  it("requires at least one valid working day", () => {
    const empty = schema.safeParse({ ...validValues, workingDays: [] });
    expect(empty.success).toBe(false);
    if (!empty.success) {
      expect(empty.error.issues[0]?.path).toEqual(["workingDays"]);
      expect(empty.error.issues[0]?.message).toBe(
        enMessages.shifts.validation.workingDaysRequired,
      );
    }

    expect(schema.safeParse({ ...validValues, workingDays: [7] }).success).toBe(false);
  });
});

describe("shift form serialization", () => {
  it("normalizes working days to unique, sorted valid weekdays", () => {
    expect(normalizeWorkingDays([5, 1, 5, 7, -1, 0, 3])).toEqual([0, 1, 3, 5]);
    expect(normalizeWorkingDays([])).toEqual([]);
  });

  it("maps a shift to form values with creation defaults", () => {
    expect(shiftToFormValues(shiftFixture)).toEqual({
      name: "Day Shift",
      startTime: "09:00",
      endTime: "17:30",
      breakMinutes: "30",
      graceMinutes: "10",
      workingDays: [1, 2, 3, 4, 5],
      isActive: true,
    });

    expect(shiftToFormValues(null)).toEqual({
      name: "",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: "0",
      graceMinutes: "0",
      workingDays: [1, 2, 3, 4, 5],
      isActive: true,
    });

    expect(
      shiftToFormValues({
        ...shiftFixture,
        workingDays: [5, 1, 5],
        isActive: false,
      }),
    ).toMatchObject({ workingDays: [1, 5], isActive: false });
  });

  it("trims values and converts minute strings to numbers", () => {
    expect(
      formValuesToShiftInput({
        name: "  Evening Shift  ",
        startTime: " 14:00 ",
        endTime: " 22:00 ",
        breakMinutes: " 030 ",
        graceMinutes: "05",
        workingDays: [5, 2, 5],
        isActive: false,
      }),
    ).toEqual({
      name: "Evening Shift",
      startTime: "14:00",
      endTime: "22:00",
      breakMinutes: 30,
      graceMinutes: 5,
      workingDays: [2, 5],
      isActive: false,
    });

    expect(
      formValuesToUpdateShiftInput({
        name: "Night Shift",
        startTime: "22:00",
        endTime: "06:00",
        breakMinutes: "0",
        graceMinutes: "0",
        workingDays: [0, 6],
        isActive: true,
      }),
    ).toEqual({
      name: "Night Shift",
      startTime: "22:00",
      endTime: "06:00",
      breakMinutes: 0,
      graceMinutes: 0,
      workingDays: [0, 6],
      isActive: true,
    });
  });
});

describe("shift error resolution", () => {
  it("localizes shift conflict codes", () => {
    expect(
      resolveShiftError(
        new ApiError({
          status: 409,
          code: "SHIFT_NAME_TAKEN",
          message: "Shift name already taken",
        }),
        t,
      ),
    ).toBe(enMessages.shifts.errors.codes.SHIFT_NAME_TAKEN);

    expect(
      resolveShiftError(
        new ApiError({
          status: 404,
          code: "SHIFT_NOT_FOUND",
          message: "Shift not found",
        }),
        t,
      ),
    ).toBe(enMessages.shifts.errors.codes.SHIFT_NOT_FOUND);
  });

  it("interpolates the employee count for in-use conflicts", () => {
    const conflict = new ApiError({
      status: 409,
      code: "SHIFT_IN_USE",
      message: "Shift has employees",
      errors: { employeeCount: 5 },
    });
    expect(resolveShiftError(conflict, t)).toBe(
      enMessages.shifts.errors.shiftInUse.replace("{count}", "5"),
    );
    expect(resolveShiftError(conflict, tBn)).toBe(
      bnMessages.shifts.errors.shiftInUse.replace("{count}", "5"),
    );
    expect(resolveShiftError(conflict, tHi)).toBe(
      hiMessages.shifts.errors.shiftInUse.replace("{count}", "5"),
    );
  });

  it("falls back to the code message when the count payload is missing or invalid", () => {
    expect(
      resolveShiftError(
        new ApiError({
          status: 409,
          code: "SHIFT_IN_USE",
          message: "Shift has employees",
          errors: { employeeCount: "5" },
        }),
        t,
      ),
    ).toBe(enMessages.shifts.errors.codes.SHIFT_IN_USE);

    expect(
      resolveShiftError(
        new ApiError({
          status: 409,
          code: "SHIFT_IN_USE",
          message: "Shift has employees",
        }),
        t,
      ),
    ).toBe(enMessages.shifts.errors.codes.SHIFT_IN_USE);
  });

  it("handles network, generic and unmapped backend errors", () => {
    expect(resolveShiftError(new NetworkError(), t)).toBe(
      enMessages.shifts.errors.network,
    );
    expect(resolveShiftError(new Error("unexpected"), t)).toBe(
      enMessages.shifts.errors.generic,
    );
    const custom = new ApiError({
      status: 400,
      code: "SOME_NEW_CODE",
      message: "Backend detail message",
    });
    expect(resolveShiftError(custom, t)).toBe("Backend detail message");
  });
});
