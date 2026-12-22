import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  HOLIDAY_DESCRIPTION_MAX_LENGTH,
  HOLIDAY_NAME_MAX_LENGTH,
  HOLIDAY_PAGE_SIZE,
  HOLIDAY_SORT_ORDER_KEYS,
  HOLIDAY_SORT_ORDER_VALUES,
  HOLIDAY_YEAR_MAX,
  HOLIDAY_YEAR_MIN,
} from "@/features/holidays/holiday-config";
import {
  buildHolidayCalendarCells,
  currentHolidayCalendarMonth,
  getHolidayMonthRange,
  groupHolidaysByDate,
  shiftHolidayCalendarMonth,
} from "@/features/holidays/holiday-calendar-utils";
import { resolveHolidayError } from "@/features/holidays/holiday-errors";
import {
  createHolidayFilterSchema,
  createHolidaySchema,
} from "@/features/holidays/holiday-schemas";
import {
  buildHolidayListQuery,
  EMPTY_HOLIDAY_FILTER_FORM_VALUES,
  EMPTY_HOLIDAY_FILTERS,
  filtersToFormValues,
  formValuesToHolidayFilters,
  formValuesToHolidayInput,
  formValuesToUpdateHolidayInput,
  hasHolidayFilters,
  holidayToFormValues,
  isStrictDateOnly,
} from "@/features/holidays/holiday-utils";
import { ApiError, NetworkError } from "@/lib/api/errors";
import type { Holiday } from "@/types/api";

const t = createTranslator<Record<string, unknown>, "holidays">({
  locale: "en",
  messages: enMessages,
  namespace: "holidays",
});

const tBn = createTranslator<Record<string, unknown>, "holidays">({
  locale: "bn",
  messages: bnMessages,
  namespace: "holidays",
});

const tHi = createTranslator<Record<string, unknown>, "holidays">({
  locale: "hi",
  messages: hiMessages,
  namespace: "holidays",
});

const holidayFixture: Holiday = {
  id: "holiday-1",
  name: "Independence Day",
  date: "2026-03-26",
  description: "National holiday",
  isOptional: false,
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2026-01-10T10:00:00.000Z",
};

describe("holiday config", () => {
  it("defines page size, year bounds, field limits and sort values", () => {
    expect(HOLIDAY_PAGE_SIZE).toBe(10);
    expect(HOLIDAY_YEAR_MIN).toBe(2000);
    expect(HOLIDAY_YEAR_MAX).toBe(2100);
    expect(HOLIDAY_NAME_MAX_LENGTH).toBe(100);
    expect(HOLIDAY_DESCRIPTION_MAX_LENGTH).toBe(500);
    expect(HOLIDAY_SORT_ORDER_VALUES).toEqual(["asc", "desc"]);
    expect(HOLIDAY_SORT_ORDER_KEYS).toEqual({
      asc: "directory.order.ascending",
      desc: "directory.order.descending",
    });
  });
});

describe("holiday form schema", () => {
  const schema = createHolidaySchema(t);
  const validValues = {
    name: "  Independence Day  ",
    date: "2026-03-26",
    description: "  National holiday  ",
    isOptional: false,
  };

  it("accepts valid holiday input and trims values", () => {
    const parsed = schema.safeParse(validValues);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        name: "Independence Day",
        date: "2026-03-26",
        description: "National holiday",
        isOptional: false,
      });
    }
    expect(
      schema.safeParse({
        ...validValues,
        description: "",
        isOptional: true,
      }).success,
    ).toBe(true);
  });

  it("rejects missing, short and long names", () => {
    const required = schema.safeParse({ ...validValues, name: "   " });
    expect(required.success).toBe(false);
    if (!required.success) {
      expect(required.error.issues[0]?.message).toBe(
        enMessages.holidays.validation.nameRequired,
      );
    }

    const short = schema.safeParse({ ...validValues, name: "A" });
    expect(short.success).toBe(false);
    if (!short.success) {
      expect(short.error.issues[0]?.message).toBe(
        enMessages.holidays.validation.nameTooShort,
      );
    }

    const tooLong = schema.safeParse({ ...validValues, name: "x".repeat(101) });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.message).toBe(
        enMessages.holidays.validation.nameTooLong,
      );
    }
  });

  it("rejects missing, malformed and rolled-over dates", () => {
    const required = schema.safeParse({ ...validValues, date: "  " });
    expect(required.success).toBe(false);
    if (!required.success) {
      expect(required.error.issues[0]?.message).toBe(
        enMessages.holidays.validation.dateRequired,
      );
    }

    for (const date of [
      "2026-3-26",
      "26-03-2026",
      "2026-02-30",
      "2026-13-01",
      "2026-00-10",
      "not-a-date",
    ]) {
      const result = schema.safeParse({ ...validValues, date });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual(["date"]);
        expect(result.error.issues[0]?.message).toBe(
          enMessages.holidays.validation.dateInvalid,
        );
      }
    }
  });

  it("rejects descriptions over 500 characters", () => {
    const result = schema.safeParse({
      ...validValues,
      description: "x".repeat(501),
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["description"]);
      expect(result.error.issues[0]?.message).toBe(
        enMessages.holidays.validation.descriptionTooLong,
      );
    }
  });

  it("localizes validation messages in Bengali and Hindi", () => {
    const bn = createHolidaySchema(tBn).safeParse({ ...validValues, name: "" });
    expect(bn.success).toBe(false);
    if (!bn.success) {
      expect(bn.error.issues[0]?.message).toBe(
        bnMessages.holidays.validation.nameRequired,
      );
    }
    const hi = createHolidaySchema(tHi).safeParse({
      ...validValues,
      date: "2026-02-30",
    });
    expect(hi.success).toBe(false);
    if (!hi.success) {
      expect(hi.error.issues[0]?.message).toBe(
        hiMessages.holidays.validation.dateInvalid,
      );
    }
  });
});

describe("holiday filter schema", () => {
  const schema = createHolidayFilterSchema(t);
  const yearMessage = enMessages.holidays.validation.yearInvalid
    .replace("{min}", String(HOLIDAY_YEAR_MIN))
    .replace("{max}", String(HOLIDAY_YEAR_MAX));

  it("accepts empty and boundary filter values", () => {
    expect(
      schema.safeParse({ year: "", from: "", to: "" }).success,
    ).toBe(true);
    expect(
      schema.safeParse({
        year: "2000",
        from: "2026-01-01",
        to: "2026-01-01",
      }).success,
    ).toBe(true);
    expect(
      schema.safeParse({ year: "2100", from: "", to: "" }).success,
    ).toBe(true);
  });

  it("rejects out-of-range and malformed years", () => {
    for (const year of ["1999", "2101", "abc", "2026.5", "-2026"]) {
      const result = schema.safeParse({ year, from: "", to: "" });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual(["year"]);
        expect(result.error.issues[0]?.message).toBe(yearMessage);
      }
    }
  });

  it("rejects invalid dates and ranges where start is after end", () => {
    const invalidDate = schema.safeParse({
      year: "",
      from: "2026-02-31",
      to: "",
    });
    expect(invalidDate.success).toBe(false);
    if (!invalidDate.success) {
      expect(invalidDate.error.issues[0]?.path).toEqual(["from"]);
      expect(invalidDate.error.issues[0]?.message).toBe(
        enMessages.holidays.validation.dateInvalid,
      );
    }

    const reversed = schema.safeParse({
      year: "",
      from: "2026-04-10",
      to: "2026-04-09",
    });
    expect(reversed.success).toBe(false);
    if (!reversed.success) {
      expect(reversed.error.issues[0]?.path).toEqual(["to"]);
      expect(reversed.error.issues[0]?.message).toBe(
        enMessages.holidays.validation.fromAfterTo,
      );
    }
  });
});

describe("holiday form and filter serialization", () => {
  it("checks strict date-only values", () => {
    expect(isStrictDateOnly("2026-03-26")).toBe(true);
    expect(isStrictDateOnly("2024-02-29")).toBe(true);
    expect(isStrictDateOnly("2026-02-29")).toBe(false);
    expect(isStrictDateOnly("2026-02-31")).toBe(false);
    expect(isStrictDateOnly("2026-3-26")).toBe(false);
    expect(isStrictDateOnly("")).toBe(false);
  });

  it("maps a holiday to form values", () => {
    expect(holidayToFormValues(holidayFixture)).toEqual({
      name: "Independence Day",
      date: "2026-03-26",
      description: "National holiday",
      isOptional: false,
    });
    expect(holidayToFormValues(null)).toEqual({
      name: "",
      date: "",
      description: "",
      isOptional: false,
    });
    expect(
      holidayToFormValues({ ...holidayFixture, description: null, isOptional: true }),
    ).toMatchObject({ description: "", isOptional: true });
  });

  it("trims values and converts blank descriptions to null", () => {
    expect(
      formValuesToHolidayInput({
        name: "  Eid Holiday  ",
        date: " 2026-05-01 ",
        description: "   ",
        isOptional: true,
      }),
    ).toEqual({
      name: "Eid Holiday",
      date: "2026-05-01",
      description: null,
      isOptional: true,
    });
    expect(
      formValuesToUpdateHolidayInput({
        name: " Eid Holiday ",
        date: "2026-05-01",
        description: "  Family day  ",
        isOptional: false,
      }),
    ).toEqual({
      name: "Eid Holiday",
      date: "2026-05-01",
      description: "Family day",
      isOptional: false,
    });
  });

  it("maps filters to and from form values", () => {
    expect(filtersToFormValues({ year: 2026, from: "2026-01-01", to: "2026-12-31" })).toEqual({
      year: "2026",
      from: "2026-01-01",
      to: "2026-12-31",
    });
    expect(filtersToFormValues(EMPTY_HOLIDAY_FILTERS)).toEqual(
      EMPTY_HOLIDAY_FILTER_FORM_VALUES,
    );
    expect(
      formValuesToHolidayFilters({
        year: " 2026 ",
        from: " 2026-01-01 ",
        to: " 2026-12-31 ",
      }),
    ).toEqual({ year: 2026, from: "2026-01-01", to: "2026-12-31" });
    expect(formValuesToHolidayFilters({ year: "  ", from: "", to: "" })).toEqual(
      EMPTY_HOLIDAY_FILTERS,
    );
  });

  it("detects active filters and builds API query params", () => {
    expect(hasHolidayFilters("", EMPTY_HOLIDAY_FILTERS)).toBe(false);
    expect(hasHolidayFilters("  ", EMPTY_HOLIDAY_FILTERS)).toBe(false);
    expect(hasHolidayFilters("eid", EMPTY_HOLIDAY_FILTERS)).toBe(true);
    expect(
      hasHolidayFilters("", { year: 2026, from: "", to: "" }),
    ).toBe(true);
    expect(hasHolidayFilters("", { year: null, from: "2026-01-01", to: "" })).toBe(
      true,
    );

    expect(
      buildHolidayListQuery({
        page: 1,
        search: "   ",
        filters: EMPTY_HOLIDAY_FILTERS,
        sortOrder: "asc",
      }),
    ).toEqual({ page: 1, limit: 10, sortOrder: "asc" });

    expect(
      buildHolidayListQuery({
        page: 2,
        search: "  eid ",
        filters: { year: 2026, from: "2026-01-01", to: "2026-12-31" },
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 2,
      limit: 10,
      search: "eid",
      year: 2026,
      from: "2026-01-01",
      to: "2026-12-31",
      sortOrder: "desc",
    });
  });
});

describe("holiday calendar helpers", () => {
  it("computes current month and inclusive month ranges", () => {
    expect(currentHolidayCalendarMonth(new Date(2026, 11, 15))).toEqual({
      year: 2026,
      month: 12,
    });
    expect(getHolidayMonthRange(2024, 2)).toEqual({
      from: "2024-02-01",
      to: "2024-02-29",
    });
    expect(getHolidayMonthRange(2026, 12)).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
  });

  it("shifts months across year boundaries", () => {
    expect(shiftHolidayCalendarMonth({ year: 2026, month: 1 }, -1)).toEqual({
      year: 2025,
      month: 12,
    });
    expect(shiftHolidayCalendarMonth({ year: 2026, month: 12 }, 1)).toEqual({
      year: 2027,
      month: 1,
    });
    expect(shiftHolidayCalendarMonth({ year: 2026, month: 6 }, 1)).toEqual({
      year: 2026,
      month: 7,
    });
  });

  it("builds a 42-cell Sunday-first month grid and marks today", () => {
    const cells = buildHolidayCalendarCells(2026, 1, "2026-01-15");
    expect(cells).toHaveLength(42);
    expect(cells[0]).toEqual({
      date: "2025-12-28",
      day: 28,
      isCurrentMonth: false,
      isToday: false,
    });
    expect(cells[4]).toEqual({
      date: "2026-01-01",
      day: 1,
      isCurrentMonth: true,
      isToday: false,
    });
    expect(cells.find((cell) => cell.isToday)?.date).toBe("2026-01-15");
    expect(cells.at(-1)?.date).toBe("2026-02-07");
  });

  it("groups multiple holidays on the same date", () => {
    const grouped = groupHolidaysByDate([
      holidayFixture,
      { ...holidayFixture, id: "holiday-2", name: "Second Holiday", isOptional: true },
      { ...holidayFixture, id: "holiday-3", date: "2026-04-01", name: "April Holiday" },
    ]);
    expect(grouped.get("2026-03-26")?.map((holiday) => holiday.id)).toEqual([
      "holiday-1",
      "holiday-2",
    ]);
    expect(grouped.get("2026-04-01")?.map((holiday) => holiday.id)).toEqual([
      "holiday-3",
    ]);
    expect(grouped.get("2026-05-01")).toBeUndefined();
  });
});

describe("holiday error resolution", () => {
  it("localizes holiday conflict and not-found codes", () => {
    expect(
      resolveHolidayError(
        new ApiError({
          status: 409,
          code: "HOLIDAY_EXISTS",
          message: "Holiday already exists",
        }),
        t,
      ),
    ).toBe(enMessages.holidays.errors.codes.HOLIDAY_EXISTS);

    expect(
      resolveHolidayError(
        new ApiError({
          status: 404,
          code: "HOLIDAY_NOT_FOUND",
          message: "Holiday not found",
        }),
        t,
      ),
    ).toBe(enMessages.holidays.errors.codes.HOLIDAY_NOT_FOUND);

    expect(
      resolveHolidayError(
        new ApiError({
          status: 409,
          code: "HOLIDAY_EXISTS",
          message: "Holiday already exists",
        }),
        tBn,
      ),
    ).toBe(bnMessages.holidays.errors.codes.HOLIDAY_EXISTS);

    expect(
      resolveHolidayError(
        new ApiError({
          status: 404,
          code: "HOLIDAY_NOT_FOUND",
          message: "Holiday not found",
        }),
        tHi,
      ),
    ).toBe(hiMessages.holidays.errors.codes.HOLIDAY_NOT_FOUND);
  });

  it("handles network, generic and unmapped backend errors", () => {
    expect(resolveHolidayError(new NetworkError(), t)).toBe(
      enMessages.holidays.errors.network,
    );
    expect(resolveHolidayError(new Error("unexpected"), t)).toBe(
      enMessages.holidays.errors.generic,
    );
    expect(
      resolveHolidayError(
        new ApiError({
          status: 400,
          code: "SOME_NEW_CODE",
          message: "Backend detail message",
        }),
        t,
      ),
    ).toBe("Backend detail message");
  });
});
