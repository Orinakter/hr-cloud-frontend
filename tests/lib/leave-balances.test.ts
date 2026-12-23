import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  LEAVE_BALANCE_ALLOCATED_DAYS_MAX,
  LEAVE_BALANCE_ALLOCATED_DAYS_MIN,
  LEAVE_BALANCE_ALL_YEARS,
  LEAVE_BALANCE_PAGE_SIZE,
  LEAVE_BALANCE_YEAR_MAX,
  LEAVE_BALANCE_YEAR_MIN,
  isLeaveBalanceYearFilter,
  isValidLeaveBalanceYear,
} from "@/features/leave/balances/leave-balances-config";
import { resolveLeaveBalanceError } from "@/features/leave/balances/leave-balances-errors";
import {
  createInitializeBalancesSchema,
  createLeaveBalanceSchema,
} from "@/features/leave/balances/leave-balances-schemas";
import {
  EMPTY_LEAVE_BALANCE_FILTERS,
  EMPTY_LEAVE_BALANCE_FORM_VALUES,
  buildLeaveBalanceListQuery,
  emptyInitializeBalancesFormValues,
  getLeaveBalanceInvalidationKeys,
  hasLeaveBalanceFilters,
  initializeBalancesFormValuesToInput,
  leaveBalanceFormValuesToInput,
  leaveBalanceToFormValues,
} from "@/features/leave/balances/leave-balances-utils";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import type { LeaveBalance } from "@/types/api";

const t = createTranslator<Record<string, unknown>, "leaveBalances">({
  locale: "en",
  messages: enMessages,
  namespace: "leaveBalances",
});

const tBn = createTranslator<Record<string, unknown>, "leaveBalances">({
  locale: "bn",
  messages: bnMessages,
  namespace: "leaveBalances",
});

const tHi = createTranslator<Record<string, unknown>, "leaveBalances">({
  locale: "hi",
  messages: hiMessages,
  namespace: "leaveBalances",
});

const balanceFixture: LeaveBalance = {
  id: "bal-1",
  employeeId: "emp-1",
  employee: {
    id: "emp-1",
    employeeCode: "EMP-001",
    firstName: "Ayesha",
    lastName: "Rahman",
    fullName: "Ayesha Rahman",
    departmentId: "dep-1",
  },
  leaveTypeId: "type-1",
  leaveType: { id: "type-1", name: "Annual Leave", code: "ANNUAL" },
  year: 2026,
  allocatedDays: 12,
  usedDays: 3,
  remainingDays: 9,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

describe("leave balance config", () => {
  it("defines bounds, page size and year filter helpers", () => {
    expect(LEAVE_BALANCE_PAGE_SIZE).toBe(10);
    expect(LEAVE_BALANCE_YEAR_MIN).toBe(2000);
    expect(LEAVE_BALANCE_YEAR_MAX).toBe(2100);
    expect(LEAVE_BALANCE_ALLOCATED_DAYS_MIN).toBe(0);
    expect(LEAVE_BALANCE_ALLOCATED_DAYS_MAX).toBe(365);
    expect(LEAVE_BALANCE_ALL_YEARS).toBe("all");

    expect(isLeaveBalanceYearFilter("all")).toBe(true);
    expect(isLeaveBalanceYearFilter("2026")).toBe(true);
    expect(isLeaveBalanceYearFilter("26")).toBe(false);
    expect(isLeaveBalanceYearFilter("abcd")).toBe(false);
    expect(isLeaveBalanceYearFilter("")).toBe(false);

    expect(isValidLeaveBalanceYear("2000")).toBe(true);
    expect(isValidLeaveBalanceYear("2100")).toBe(true);
    expect(isValidLeaveBalanceYear("1999")).toBe(false);
    expect(isValidLeaveBalanceYear("2101")).toBe(false);
    expect(isValidLeaveBalanceYear("2026.5")).toBe(false);
    expect(isValidLeaveBalanceYear("abcd")).toBe(false);
  });
});

describe("leave balance schemas", () => {
  it("requires employee, leave type, year and allocation with bounds", () => {
    const schema = createLeaveBalanceSchema(t);
    const empty = schema.safeParse({
      employeeId: "",
      leaveTypeId: "",
      year: "",
      allocatedDays: "",
    });
    expect(empty.success).toBe(false);
    if (!empty.success) {
      const messages = empty.error.issues.map((issue) => issue.message);
      expect(messages).toContain(enMessages.leaveBalances.validation.employeeRequired);
      expect(messages).toContain(enMessages.leaveBalances.validation.leaveTypeRequired);
      expect(messages).toContain(enMessages.leaveBalances.validation.yearRequired);
      expect(messages).toContain(enMessages.leaveBalances.validation.allocatedDaysRequired);
    }

    const invalidYear = schema.safeParse({
      employeeId: "emp-1",
      leaveTypeId: "type-1",
      year: "1999",
      allocatedDays: "12",
    });
    expect(invalidYear.success).toBe(false);

    const negativeDays = schema.safeParse({
      employeeId: "emp-1",
      leaveTypeId: "type-1",
      year: "2026",
      allocatedDays: "-1",
    });
    expect(negativeDays.success).toBe(false);

    const tooManyDecimals = schema.safeParse({
      employeeId: "emp-1",
      leaveTypeId: "type-1",
      year: "2026",
      allocatedDays: "12.345",
    });
    expect(tooManyDecimals.success).toBe(false);

    const tooManyDays = schema.safeParse({
      employeeId: "emp-1",
      leaveTypeId: "type-1",
      year: "2026",
      allocatedDays: "365.01",
    });
    expect(tooManyDays.success).toBe(false);

    const valid = schema.safeParse({
      employeeId: "emp-1",
      leaveTypeId: "type-1",
      year: "2026",
      allocatedDays: "12.5",
    });
    expect(valid.success).toBe(true);
  });

  it("validates the initialization year", () => {
    const schema = createInitializeBalancesSchema(t);
    expect(schema.safeParse({ year: "" }).success).toBe(false);
    expect(schema.safeParse({ year: "1999" }).success).toBe(false);
    expect(schema.safeParse({ year: "2101" }).success).toBe(false);
    expect(schema.safeParse({ year: "2026" }).success).toBe(true);
  });
});

describe("leave balance utils", () => {
  it("builds list queries from filters and omits empty values", () => {
    expect(
      buildLeaveBalanceListQuery(1, { ...EMPTY_LEAVE_BALANCE_FILTERS }),
    ).toEqual({ page: 1, limit: LEAVE_BALANCE_PAGE_SIZE });

    expect(
      buildLeaveBalanceListQuery(3, {
        yearFilter: "2026",
        employeeId: " emp-1 ",
        leaveTypeId: " type-1 ",
      }),
    ).toEqual({
      page: 3,
      limit: LEAVE_BALANCE_PAGE_SIZE,
      year: 2026,
      employeeId: "emp-1",
      leaveTypeId: "type-1",
    });

    expect(
      buildLeaveBalanceListQuery(0, {
        yearFilter: LEAVE_BALANCE_ALL_YEARS,
        employeeId: "",
        leaveTypeId: "",
      }),
    ).toEqual({ page: 1, limit: LEAVE_BALANCE_PAGE_SIZE });
  });

  it("detects active filters", () => {
    expect(hasLeaveBalanceFilters({ ...EMPTY_LEAVE_BALANCE_FILTERS })).toBe(false);
    expect(
      hasLeaveBalanceFilters({ ...EMPTY_LEAVE_BALANCE_FILTERS, yearFilter: "2026" }),
    ).toBe(true);
    expect(
      hasLeaveBalanceFilters({ ...EMPTY_LEAVE_BALANCE_FILTERS, employeeId: "emp-1" }),
    ).toBe(true);
    expect(
      hasLeaveBalanceFilters({ ...EMPTY_LEAVE_BALANCE_FILTERS, leaveTypeId: "type-1" }),
    ).toBe(true);
  });

  it("converts between leave balance forms, inputs and balances", () => {
    expect(leaveBalanceToFormValues(balanceFixture)).toEqual({
      employeeId: "emp-1",
      leaveTypeId: "type-1",
      year: "2026",
      allocatedDays: "12",
    });
    expect(leaveBalanceToFormValues(null)).toEqual(EMPTY_LEAVE_BALANCE_FORM_VALUES);

    expect(
      leaveBalanceFormValuesToInput({
        employeeId: " emp-1 ",
        leaveTypeId: " type-1 ",
        year: " 2026 ",
        allocatedDays: " 12.5 ",
      }),
    ).toEqual({
      employeeId: "emp-1",
      leaveTypeId: "type-1",
      year: 2026,
      allocatedDays: 12.5,
    });

    expect(emptyInitializeBalancesFormValues(2026)).toEqual({ year: "2026" });
    expect(initializeBalancesFormValuesToInput({ year: " 2027 " })).toEqual({
      year: 2027,
    });
  });

  it("returns invalidation keys for balance mutations", () => {
    expect(getLeaveBalanceInvalidationKeys()).toEqual([
      queryKeys.leave.balancesAll,
      queryKeys.analytics.dashboard,
    ]);
  });
});

describe("leave balance error resolution", () => {
  it("formats below-used conflicts with localized numbers", () => {
    const error = new ApiError({
      status: 409,
      code: "LEAVE_BALANCE_BELOW_USED",
      message: "Allocated days cannot be lower than the already used days",
      errors: { usedDays: 4, allocatedDays: 2.5 },
    });

    expect(resolveLeaveBalanceError(error, t, "en")).toBe(
      enMessages.leaveBalances.errors.belowUsed
        .replace("{used}", "4")
        .replace("{allocated}", "2.5"),
    );
    expect(resolveLeaveBalanceError(error, tBn, "bn")).toBe(
      bnMessages.leaveBalances.errors.belowUsed
        .replace("{used}", "৪")
        .replace("{allocated}", "২.৫"),
    );
    expect(resolveLeaveBalanceError(error, tHi, "hi")).toBe(
      hiMessages.leaveBalances.errors.belowUsed
        .replace("{used}", "4")
        .replace("{allocated}", "2.5"),
    );
  });

  it("maps known codes and falls back for unknown and network errors", () => {
    const codeError = new ApiError({
      status: 404,
      code: "EMPLOYEE_NOT_FOUND",
      message: "Employee not found",
    });
    expect(resolveLeaveBalanceError(codeError, t, "en")).toBe(
      enMessages.leaveBalances.errors.codes.EMPLOYEE_NOT_FOUND,
    );

    const validationError = new ApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Validation failed",
    });
    expect(resolveLeaveBalanceError(validationError, t, "en")).toBe(
      enMessages.leaveBalances.errors.codes.VALIDATION_ERROR,
    );

    const unknownError = new ApiError({
      status: 500,
      code: "SOMETHING_ELSE",
      message: "Backend failure detail",
    });
    expect(resolveLeaveBalanceError(unknownError, t, "en")).toBe(
      "Backend failure detail",
    );

    expect(resolveLeaveBalanceError(new NetworkError(), t, "en")).toBe(
      enMessages.leaveBalances.errors.network,
    );
  });
});
