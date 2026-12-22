import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  LEAVE_TYPE_ACTIVE_FILTER_KEYS,
  LEAVE_TYPE_ACTIVE_FILTER_VALUES,
  LEAVE_TYPE_CODE_MAX_LENGTH,
  LEAVE_TYPE_CODE_MIN_LENGTH,
  LEAVE_TYPE_CODE_PATTERN,
  LEAVE_TYPE_DEFAULT_DAYS_MAX,
  LEAVE_TYPE_DEFAULT_DAYS_MIN,
  LEAVE_TYPE_DEFAULT_DAYS_PATTERN,
  LEAVE_TYPE_DESCRIPTION_MAX_LENGTH,
  LEAVE_TYPE_NAME_MAX_LENGTH,
  LEAVE_TYPE_PAGE_SIZE,
  LEAVE_TYPE_SORT_BY_VALUES,
  LEAVE_TYPE_SORT_KEYS,
  isLeaveTypeActiveFilter,
  isLeaveTypeSortBy,
} from "@/features/leave/leave-types-config";
import { resolveLeaveTypeError } from "@/features/leave/leave-types-errors";
import { createLeaveTypeSchema } from "@/features/leave/leave-types-schemas";
import {
  buildLeaveTypeListQuery,
  formValuesToLeaveTypeInput,
  formValuesToUpdateLeaveTypeInput,
  leaveTypeToFormValues,
} from "@/features/leave/leave-types-utils";
import { ApiError, NetworkError } from "@/lib/api/errors";
import type { LeaveType } from "@/types/api";

const t = createTranslator<Record<string, unknown>, "leaveTypes">({
  locale: "en",
  messages: enMessages,
  namespace: "leaveTypes",
});

const tBn = createTranslator<Record<string, unknown>, "leaveTypes">({
  locale: "bn",
  messages: bnMessages,
  namespace: "leaveTypes",
});

const tHi = createTranslator<Record<string, unknown>, "leaveTypes">({
  locale: "hi",
  messages: hiMessages,
  namespace: "leaveTypes",
});

const leaveTypeFixture: LeaveType = {
  id: "leave-type-1",
  name: "Annual Leave",
  code: "ANNUAL",
  description: "Yearly paid entitlement",
  defaultAnnualDays: 12,
  isPaid: true,
  requiresApproval: true,
  isActive: true,
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2026-01-10T10:00:00.000Z",
};

describe("leave type config", () => {
  it("defines page size, field limits and sort values", () => {
    expect(LEAVE_TYPE_PAGE_SIZE).toBe(10);
    expect(LEAVE_TYPE_NAME_MAX_LENGTH).toBe(100);
    expect(LEAVE_TYPE_CODE_MIN_LENGTH).toBe(2);
    expect(LEAVE_TYPE_CODE_MAX_LENGTH).toBe(30);
    expect(LEAVE_TYPE_DESCRIPTION_MAX_LENGTH).toBe(500);
    expect(LEAVE_TYPE_DEFAULT_DAYS_MIN).toBe(0);
    expect(LEAVE_TYPE_DEFAULT_DAYS_MAX).toBe(365);
    expect(LEAVE_TYPE_SORT_BY_VALUES).toEqual(["name", "code", "createdAt"]);
    expect(LEAVE_TYPE_SORT_KEYS).toEqual({
      name: "directory.sort.name",
      code: "directory.sort.code",
      createdAt: "directory.sort.createdAt",
    });
    expect(LEAVE_TYPE_ACTIVE_FILTER_VALUES).toEqual(["all", "active", "inactive"]);
    expect(LEAVE_TYPE_ACTIVE_FILTER_KEYS).toEqual({
      all: "directory.statusAll",
      active: "directory.statusActive",
      inactive: "directory.statusInactive",
    });
  });

  it("narrows supported sort fields and active filters", () => {
    expect(isLeaveTypeSortBy("name")).toBe(true);
    expect(isLeaveTypeSortBy("code")).toBe(true);
    expect(isLeaveTypeSortBy("createdAt")).toBe(true);
    expect(isLeaveTypeSortBy("updatedAt")).toBe(false);
    expect(isLeaveTypeSortBy("defaultAnnualDays")).toBe(false);
    expect(isLeaveTypeSortBy("")).toBe(false);

    expect(isLeaveTypeActiveFilter("all")).toBe(true);
    expect(isLeaveTypeActiveFilter("active")).toBe(true);
    expect(isLeaveTypeActiveFilter("inactive")).toBe(true);
    expect(isLeaveTypeActiveFilter("true")).toBe(false);
  });

  it("validates leave type codes and default day formats", () => {
    expect(LEAVE_TYPE_CODE_PATTERN.test("ANNUAL")).toBe(true);
    expect(LEAVE_TYPE_CODE_PATTERN.test("annual_leave-2")).toBe(true);
    expect(LEAVE_TYPE_CODE_PATTERN.test("ANNUAL LEAVE")).toBe(false);
    expect(LEAVE_TYPE_CODE_PATTERN.test("ANNUAL@")).toBe(false);

    expect(LEAVE_TYPE_DEFAULT_DAYS_PATTERN.test("0")).toBe(true);
    expect(LEAVE_TYPE_DEFAULT_DAYS_PATTERN.test("12")).toBe(true);
    expect(LEAVE_TYPE_DEFAULT_DAYS_PATTERN.test("12.5")).toBe(true);
    expect(LEAVE_TYPE_DEFAULT_DAYS_PATTERN.test("12.25")).toBe(true);
    expect(LEAVE_TYPE_DEFAULT_DAYS_PATTERN.test("12.345")).toBe(false);
    expect(LEAVE_TYPE_DEFAULT_DAYS_PATTERN.test("-1")).toBe(false);
    expect(LEAVE_TYPE_DEFAULT_DAYS_PATTERN.test("abc")).toBe(false);
  });
});

describe("leave type schemas", () => {
  const schema = createLeaveTypeSchema(t);

  const validValues = {
    name: "  Annual Leave  ",
    code: "  annual  ",
    defaultAnnualDays: "12",
    description: "  Yearly entitlement  ",
    isPaid: true,
    requiresApproval: true,
    isActive: true,
  };

  it("accepts valid leave type input including boundary values", () => {
    expect(schema.safeParse(validValues).success).toBe(true);
    expect(
      schema.safeParse({
        ...validValues,
        defaultAnnualDays: "0",
        description: "",
        isPaid: false,
        requiresApproval: false,
        isActive: false,
      }).success,
    ).toBe(true);
    expect(
      schema.safeParse({
        ...validValues,
        name: "A".repeat(LEAVE_TYPE_NAME_MAX_LENGTH),
        code: "A".repeat(LEAVE_TYPE_CODE_MAX_LENGTH),
        defaultAnnualDays: "364.75",
        description: "D".repeat(LEAVE_TYPE_DESCRIPTION_MAX_LENGTH),
      }).success,
    ).toBe(true);
    expect(schema.safeParse({ ...validValues, defaultAnnualDays: "0.5" }).success).toBe(
      true,
    );
  });

  it("rejects missing, short and long names", () => {
    const required = schema.safeParse({ ...validValues, name: "   " });
    expect(required.success).toBe(false);
    if (!required.success) {
      expect(required.error.issues[0]?.path).toEqual(["name"]);
      expect(required.error.issues[0]?.message).toBe(
        enMessages.leaveTypes.validation.nameRequired,
      );
    }

    const short = schema.safeParse({ ...validValues, name: "A" });
    expect(short.success).toBe(false);
    if (!short.success) {
      expect(short.error.issues[0]?.message).toBe(
        enMessages.leaveTypes.validation.nameTooShort,
      );
    }

    const tooLong = schema.safeParse({
      ...validValues,
      name: "x".repeat(LEAVE_TYPE_NAME_MAX_LENGTH + 1),
    });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.message).toBe(
        enMessages.leaveTypes.validation.nameTooLong,
      );
    }
  });

  it("rejects missing, short, long and malformed codes", () => {
    const required = schema.safeParse({ ...validValues, code: "   " });
    expect(required.success).toBe(false);
    if (!required.success) {
      expect(required.error.issues[0]?.message).toBe(
        enMessages.leaveTypes.validation.codeRequired,
      );
    }

    const short = schema.safeParse({ ...validValues, code: "A" });
    expect(short.success).toBe(false);
    if (!short.success) {
      expect(short.error.issues[0]?.message).toBe(
        enMessages.leaveTypes.validation.codeTooShort,
      );
    }

    const tooLong = schema.safeParse({
      ...validValues,
      code: "A".repeat(LEAVE_TYPE_CODE_MAX_LENGTH + 1),
    });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.message).toBe(
        enMessages.leaveTypes.validation.codeTooLong,
      );
    }

    const malformed = schema.safeParse({ ...validValues, code: "annual leave!" });
    expect(malformed.success).toBe(false);
    if (!malformed.success) {
      expect(malformed.error.issues[0]?.message).toBe(
        enMessages.leaveTypes.validation.codeInvalid,
      );
    }
  });

  it("rejects missing, malformed and out-of-range default annual days", () => {
    const required = schema.safeParse({ ...validValues, defaultAnnualDays: "  " });
    expect(required.success).toBe(false);
    if (!required.success) {
      expect(required.error.issues[0]?.path).toEqual(["defaultAnnualDays"]);
      expect(required.error.issues[0]?.message).toBe(
        enMessages.leaveTypes.validation.defaultDaysRequired,
      );
    }

    const invalidMessage = enMessages.leaveTypes.validation.defaultDaysInvalid
      .replace("{min}", String(LEAVE_TYPE_DEFAULT_DAYS_MIN))
      .replace("{max}", String(LEAVE_TYPE_DEFAULT_DAYS_MAX));
    for (const defaultAnnualDays of [
      "-1",
      "366",
      "12 Meter",
      "12.",
      "12.345",
      "abc",
    ]) {
      const result = schema.safeParse({ ...validValues, defaultAnnualDays });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual(["defaultAnnualDays"]);
        expect(result.error.issues[0]?.message).toBe(invalidMessage);
      }
    }
  });

  it("rejects descriptions longer than the backend limit", () => {
    const tooLong = schema.safeParse({
      ...validValues,
      description: "d".repeat(LEAVE_TYPE_DESCRIPTION_MAX_LENGTH + 1),
    });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.path).toEqual(["description"]);
      expect(tooLong.error.issues[0]?.message).toBe(
        enMessages.leaveTypes.validation.descriptionTooLong,
      );
    }
  });
});

describe("leave type form serialization", () => {
  it("maps a leave type to form values with creation defaults", () => {
    expect(leaveTypeToFormValues(leaveTypeFixture)).toEqual({
      name: "Annual Leave",
      code: "ANNUAL",
      defaultAnnualDays: "12",
      description: "Yearly paid entitlement",
      isPaid: true,
      requiresApproval: true,
      isActive: true,
    });

    expect(leaveTypeToFormValues(null)).toEqual({
      name: "",
      code: "",
      defaultAnnualDays: "0",
      description: "",
      isPaid: true,
      requiresApproval: true,
      isActive: true,
    });

    expect(
      leaveTypeToFormValues({
        ...leaveTypeFixture,
        description: null,
        defaultAnnualDays: 6.5,
        isPaid: false,
        requiresApproval: false,
        isActive: false,
      }),
    ).toEqual({
      name: "Annual Leave",
      code: "ANNUAL",
      defaultAnnualDays: "6.5",
      description: "",
      isPaid: false,
      requiresApproval: false,
      isActive: false,
    });
  });

  it("trims values, uppercases codes and converts blank descriptions to null", () => {
    expect(
      formValuesToLeaveTypeInput({
        name: "  Maternity Leave  ",
        code: "  mat_1  ",
        defaultAnnualDays: " 90.5 ",
        description: "  Parental leave  ",
        isPaid: true,
        requiresApproval: false,
        isActive: true,
      }),
    ).toEqual({
      name: "Maternity Leave",
      code: "MAT_1",
      defaultAnnualDays: 90.5,
      description: "Parental leave",
      isPaid: true,
      requiresApproval: false,
      isActive: true,
    });

    expect(
      formValuesToUpdateLeaveTypeInput({
        name: "Sick Leave",
        code: "sick",
        defaultAnnualDays: "0",
        description: "   ",
        isPaid: false,
        requiresApproval: true,
        isActive: false,
      }),
    ).toEqual({
      name: "Sick Leave",
      code: "SICK",
      defaultAnnualDays: 0,
      description: null,
      isPaid: false,
      requiresApproval: true,
      isActive: false,
    });
  });

  it("builds list queries with trimmed search and optional active filter", () => {
    expect(
      buildLeaveTypeListQuery({
        page: 1,
        search: "  annual  ",
        activeFilter: "active",
        sortBy: "name",
        sortOrder: "asc",
      }),
    ).toEqual({
      page: 1,
      limit: LEAVE_TYPE_PAGE_SIZE,
      search: "annual",
      isActive: true,
      sortBy: "name",
      sortOrder: "asc",
    });

    expect(
      buildLeaveTypeListQuery({
        page: 3,
        search: "   ",
        activeFilter: "inactive",
        sortBy: "code",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 3,
      limit: LEAVE_TYPE_PAGE_SIZE,
      isActive: false,
      sortBy: "code",
      sortOrder: "desc",
    });

    expect(
      buildLeaveTypeListQuery({
        page: 1,
        search: "",
        activeFilter: "all",
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 1,
      limit: LEAVE_TYPE_PAGE_SIZE,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
  });
});

describe("leave type error resolution", () => {
  it("localizes leave type conflict and not-found codes", () => {
    expect(
      resolveLeaveTypeError(
        new ApiError({
          status: 409,
          code: "LEAVE_TYPE_CODE_TAKEN",
          message: "Code already taken",
        }),
        t,
      ),
    ).toBe(enMessages.leaveTypes.errors.codes.LEAVE_TYPE_CODE_TAKEN);

    expect(
      resolveLeaveTypeError(
        new ApiError({
          status: 409,
          code: "LEAVE_TYPE_NAME_TAKEN",
          message: "Name already taken",
        }),
        t,
      ),
    ).toBe(enMessages.leaveTypes.errors.codes.LEAVE_TYPE_NAME_TAKEN);

    expect(
      resolveLeaveTypeError(
        new ApiError({
          status: 404,
          code: "LEAVE_TYPE_NOT_FOUND",
          message: "Leave type not found",
        }),
        t,
      ),
    ).toBe(enMessages.leaveTypes.errors.codes.LEAVE_TYPE_NOT_FOUND);
  });

  it("interpolates the request count for in-use conflicts", () => {
    const conflict = new ApiError({
      status: 409,
      code: "LEAVE_TYPE_IN_USE",
      message: "Leave type is in use",
      errors: { requestCount: 7 },
    });
    expect(resolveLeaveTypeError(conflict, t)).toBe(
      enMessages.leaveTypes.errors.leaveTypeInUse.replace("{count}", "7"),
    );
    expect(resolveLeaveTypeError(conflict, tBn)).toBe(
      bnMessages.leaveTypes.errors.leaveTypeInUse.replace("{count}", "7"),
    );
    expect(resolveLeaveTypeError(conflict, tHi)).toBe(
      hiMessages.leaveTypes.errors.leaveTypeInUse.replace("{count}", "7"),
    );
  });

  it("falls back to the code message when the count payload is missing or invalid", () => {
    expect(
      resolveLeaveTypeError(
        new ApiError({
          status: 409,
          code: "LEAVE_TYPE_IN_USE",
          message: "Leave type is in use",
          errors: { requestCount: "7" },
        }),
        t,
      ),
    ).toBe(enMessages.leaveTypes.errors.codes.LEAVE_TYPE_IN_USE);

    expect(
      resolveLeaveTypeError(
        new ApiError({
          status: 409,
          code: "LEAVE_TYPE_IN_USE",
          message: "Leave type is in use",
        }),
        t,
      ),
    ).toBe(enMessages.leaveTypes.errors.codes.LEAVE_TYPE_IN_USE);
  });

  it("handles network, generic and unmapped backend errors", () => {
    expect(resolveLeaveTypeError(new NetworkError(), t)).toBe(
      enMessages.leaveTypes.errors.network,
    );
    expect(resolveLeaveTypeError(new Error("unexpected"), t)).toBe(
      enMessages.leaveTypes.errors.generic,
    );
    const custom = new ApiError({
      status: 400,
      code: "SOME_NEW_CODE",
      message: "Backend detail message",
    });
    expect(resolveLeaveTypeError(custom, t)).toBe("Backend detail message");
  });
});
