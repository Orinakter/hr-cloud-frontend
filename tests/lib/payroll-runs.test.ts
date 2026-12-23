import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import { queryKeys } from "@/lib/queries/keys";
import {
  PAYROLL_ALL_MONTHS,
  PAYROLL_ALL_YEARS,
  PAYROLL_PAGE_SIZE,
} from "@/features/payroll/payroll-config";
import {
  PAYROLL_RUN_ACTION_VALUES,
  PAYROLL_RUN_SORT_BY_VALUES,
  PAYROLL_RUN_STATUS_FILTER_VALUES,
  isPayrollRunSortBy,
  isPayrollRunStatus,
  isPayrollRunStatusFilter,
} from "@/features/payroll/runs/payroll-runs-config";
import { createPayrollRunSchema } from "@/features/payroll/runs/payroll-runs-schemas";
import {
  buildPayrollRunListQuery,
  defaultPayrollAnalyticsRange,
  defaultPayrollRunFormValues,
  getAvailablePayrollRunActions,
  getPayrollRunInvalidationKeys,
  hasPayrollRunFilters,
  parsePayslipBreakdown,
  payrollRunFormValuesToInput,
} from "@/features/payroll/runs/payroll-runs-utils";

const t = createTranslator<Record<string, unknown>, "payroll">({
  locale: "en",
  messages: enMessages,
  namespace: "payroll",
});

describe("payroll runs config", () => {
  it("exposes valid sort, status and action values", () => {
    expect(PAYROLL_RUN_SORT_BY_VALUES).toEqual([
      "createdAt",
      "year",
      "month",
      "totalNetCents",
    ]);
    expect(isPayrollRunSortBy("createdAt")).toBe(true);
    expect(isPayrollRunSortBy("totalNetCents")).toBe(true);
    expect(isPayrollRunSortBy("status")).toBe(false);
    expect(isPayrollRunSortBy("updatedAt")).toBe(false);

    expect(PAYROLL_RUN_STATUS_FILTER_VALUES).toEqual([
      "all",
      "DRAFT",
      "PROCESSED",
      "PAID",
      "CANCELLED",
    ]);
    expect(isPayrollRunStatusFilter("all")).toBe(true);
    expect(isPayrollRunStatusFilter("PAID")).toBe(true);
    expect(isPayrollRunStatusFilter("issued")).toBe(false);
    expect(isPayrollRunStatus("PROCESSED")).toBe(true);
    expect(isPayrollRunStatus("INVALID")).toBe(false);

    expect(PAYROLL_RUN_ACTION_VALUES).toEqual(["process", "pay", "cancel"]);
  });
});

describe("payroll run schema and form helpers", () => {
  const schema = createPayrollRunSchema(t);

  it("validates month and year fields", () => {
    expect(schema.safeParse({ month: "1", year: "2026" }).success).toBe(true);
    expect(schema.safeParse({ month: "12", year: "2100" }).success).toBe(true);

    const empty = schema.safeParse({ month: "", year: "" });
    expect(empty.success).toBe(false);
    if (!empty.success) {
      const messages = empty.error.issues.map((issue) => issue.message);
      expect(messages).toContain(enMessages.payroll.validation.monthRequired);
      expect(messages).toContain(enMessages.payroll.validation.yearRequired);
    }

    for (const month of ["0", "13", "abc", "1.5"]) {
      const result = schema.safeParse({ month, year: "2026" });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe(
          enMessages.payroll.validation.monthInvalid,
        );
      }
    }

    for (const year of ["1999", "2101", "26", "abcd"]) {
      const result = schema.safeParse({ month: "1", year });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe(
          enMessages.payroll.validation.yearInvalid,
        );
      }
    }
  });

  it("builds default form values and converts them to API input", () => {
    const values = defaultPayrollRunFormValues(new Date(2026, 4, 15));
    expect(values).toEqual({ month: "5", year: "2026" });
    expect(payrollRunFormValuesToInput(values)).toEqual({ month: 5, year: 2026 });
  });
});

describe("payroll run list query helpers", () => {
  it("builds query parameters for valid filters and clamps page", () => {
    expect(
      buildPayrollRunListQuery({
        page: 0,
        yearFilter: PAYROLL_ALL_YEARS,
        monthFilter: PAYROLL_ALL_MONTHS,
        statusFilter: "all",
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 1,
      limit: PAYROLL_PAGE_SIZE,
      sortBy: "createdAt",
      sortOrder: "desc",
    });

    expect(
      buildPayrollRunListQuery({
        page: 3,
        yearFilter: "2026",
        monthFilter: "4",
        statusFilter: "PROCESSED",
        sortBy: "totalNetCents",
        sortOrder: "asc",
      }),
    ).toEqual({
      page: 3,
      limit: PAYROLL_PAGE_SIZE,
      year: 2026,
      month: 4,
      status: "PROCESSED",
      sortBy: "totalNetCents",
      sortOrder: "asc",
    });
  });

  it("ignores invalid year and month filters", () => {
    expect(
      buildPayrollRunListQuery({
        page: 1,
        yearFilter: "1999",
        monthFilter: "13",
        statusFilter: "all",
        sortBy: "year",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 1,
      limit: PAYROLL_PAGE_SIZE,
      sortBy: "year",
      sortOrder: "desc",
    });
  });

  it("detects active filters", () => {
    expect(
      hasPayrollRunFilters({
        yearFilter: PAYROLL_ALL_YEARS,
        monthFilter: PAYROLL_ALL_MONTHS,
        statusFilter: "all",
      }),
    ).toBe(false);
    expect(
      hasPayrollRunFilters({
        yearFilter: "2026",
        monthFilter: PAYROLL_ALL_MONTHS,
        statusFilter: "all",
      }),
    ).toBe(true);
    expect(
      hasPayrollRunFilters({
        yearFilter: PAYROLL_ALL_YEARS,
        monthFilter: "2",
        statusFilter: "all",
      }),
    ).toBe(true);
    expect(
      hasPayrollRunFilters({
        yearFilter: PAYROLL_ALL_YEARS,
        monthFilter: PAYROLL_ALL_MONTHS,
        statusFilter: "PAID",
      }),
    ).toBe(true);
  });
});

describe("payroll run lifecycle helpers", () => {
  it("returns lifecycle actions allowed per status", () => {
    expect(getAvailablePayrollRunActions("DRAFT")).toEqual(["process", "cancel"]);
    expect(getAvailablePayrollRunActions("PROCESSED")).toEqual(["pay", "cancel"]);
    expect(getAvailablePayrollRunActions("PAID")).toEqual([]);
    expect(getAvailablePayrollRunActions("CANCELLED")).toEqual([]);
  });

  it("lists root query keys invalidated by run mutations", () => {
    expect(getPayrollRunInvalidationKeys()).toEqual([
      queryKeys.payroll.runsAll,
      queryKeys.payroll.summaryAll,
      queryKeys.payroll.payslipsAll,
      queryKeys.analytics.payrollAll,
      queryKeys.analytics.dashboard,
    ]);
  });

  it("provides a current-year payroll analytics range", () => {
    expect(defaultPayrollAnalyticsRange(new Date(2026, 11, 23))).toEqual({
      from: "2026-01-01",
      to: "2026-12-23",
    });
  });
});

describe("payslip breakdown parser", () => {
  it("parses complete breakdown structures", () => {
    const parsed = parsePayslipBreakdown({
      basicSalaryCents: 450000,
      earnings: [
        {
          componentId: "comp-1",
          name: "Basic",
          type: "EARNING",
          calculationType: "FIXED",
          amountCents: 450000,
        },
        {
          componentId: "comp-2",
          name: "  House Rent  ",
          calculationType: "PERCENTAGE",
          amountCents: 50000,
        },
      ],
      deductions: [
        {
          componentId: "comp-3",
          name: "Tax",
          type: "DEDUCTION",
          calculationType: "PERCENTAGE",
          amountCents: 25000,
        },
      ],
      grossSalaryCents: 500000,
      deductionsCents: 25000,
      netSalaryCents: 475000,
    });
    expect(parsed.basicSalaryCents).toBe(450000);
    expect(parsed.hasDetails).toBe(true);
    expect(parsed.earnings).toEqual([
      {
        id: "earning-comp-1-0",
        name: "Basic",
        amountCents: 450000,
        calculationType: "FIXED",
        componentId: "comp-1",
      },
      {
        id: "earning-comp-2-1",
        name: "House Rent",
        amountCents: 50000,
        calculationType: "PERCENTAGE",
        componentId: "comp-2",
      },
    ]);
    expect(parsed.deductions).toEqual([
      {
        id: "deduction-comp-3-0",
        name: "Tax",
        amountCents: 25000,
        calculationType: "PERCENTAGE",
        componentId: "comp-3",
      },
    ]);
  });

  it("returns an empty structure for malformed or non-object breakdowns", () => {
    for (const value of [null, "text", 42, true, []]) {
      expect(parsePayslipBreakdown(value)).toEqual({
        basicSalaryCents: null,
        earnings: [],
        deductions: [],
        hasDetails: false,
      });
    }
    expect(parsePayslipBreakdown({})).toEqual({
      basicSalaryCents: null,
      earnings: [],
      deductions: [],
      hasDetails: false,
    });
    expect(parsePayslipBreakdown({ basicSalaryCents: -1, earnings: "bad" })).toEqual({
      basicSalaryCents: null,
      earnings: [],
      deductions: [],
      hasDetails: false,
    });
  });

  it("filters invalid entries and tolerates missing optional fields", () => {
    const parsed = parsePayslipBreakdown({
      earnings: [
        { name: "Basic", amountCents: 100000 },
        { name: "Negative", amountCents: -5 },
        { name: "Fraction", amountCents: 10.5 },
        { name: "", amountCents: 500 },
        { name: "Missing amount" },
        "not-an-object",
        null,
        { componentId: 7, name: "Bonus", amountCents: 2500, calculationType: 4 },
      ],
      deductions: [{ name: "Tax", amountCents: 1000, componentId: "" }],
    });
    expect(parsed.hasDetails).toBe(true);
    expect(parsed.earnings).toEqual([
      {
        id: "earning-item-0",
        name: "Basic",
        amountCents: 100000,
        calculationType: null,
        componentId: null,
      },
      {
        id: "earning-item-7",
        name: "Bonus",
        amountCents: 2500,
        calculationType: null,
        componentId: null,
      },
    ]);
    expect(parsed.deductions).toEqual([
      {
        id: "deduction-item-0",
        name: "Tax",
        amountCents: 1000,
        calculationType: null,
        componentId: null,
      },
    ]);
  });
});
