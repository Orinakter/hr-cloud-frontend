import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { resolvePayrollError } from "@/features/payroll/payroll-errors";
import {
  EMPLOYEE_SALARY_MAX_CENTS,
  EMPLOYEE_SALARY_MIN_CENTS,
  PAYROLL_ALL_MONTHS,
  PAYROLL_ALL_YEARS,
  PAYROLL_PAGE_SIZE,
  PAYROLL_RUN_STATUS_BADGE,
  PAYROLL_RUN_STATUS_VALUES,
  SALARY_COMPONENT_FIXED_MAX_CENTS,
  SALARY_COMPONENT_FIXED_MIN_CENTS,
  SALARY_COMPONENT_NAME_MAX_LENGTH,
  SALARY_COMPONENT_NAME_MIN_LENGTH,
  SALARY_COMPONENT_PERCENTAGE_MAX,
  SALARY_COMPONENT_PERCENTAGE_MIN,
  SALARY_COMPONENT_SORT_BY_VALUES,
  PAYSLIP_STATUS_BADGE,
  PAYSLIP_STATUS_KEYS,
  getPayrollYears,
  isEmployeeSalarySortBy,
  isPayrollActiveFilter,
  isPayrollMonthFilter,
  isPayrollYearFilter,
  isSalaryComponentSortBy,
  isSalaryComponentTypeFilter,
  isValidPayrollYear,
  normalizeCurrency,
} from "@/features/payroll/payroll-config";
import {
  createEmployeeSalarySchema,
  createSalaryComponentSchema,
} from "@/features/payroll/payroll-schemas";
import {
  EMPTY_EMPLOYEE_SALARY_FORM_VALUES,
  EMPTY_SALARY_COMPONENT_FORM_VALUES,
  buildEmployeeSalaryListQuery,
  buildMyPayslipListQuery,
  buildSalaryComponentListQuery,
  defaultEmployeeSalaryFormValues,
  employeeSalaryFormValuesToInput,
  employeeSalaryToFormValues,
  formatSalaryComponentValue,
  getEmployeeSalaryInvalidationKeys,
  getSalaryComponentInvalidationKeys,
  hasMyPayslipFilters,
  isValidDateOnly,
  salaryComponentFormValuesToInput,
  salaryComponentToFormValues,
} from "@/features/payroll/payroll-utils";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import { formatCents, formatRate } from "@/lib/utils/format";
import type { EmployeeSalary, SalaryComponent } from "@/types/api";

const t = createTranslator<Record<string, unknown>, "payroll">({
  locale: "en",
  messages: enMessages,
  namespace: "payroll",
});

const tBn = createTranslator<Record<string, unknown>, "payroll">({
  locale: "bn",
  messages: bnMessages,
  namespace: "payroll",
});

const tHi = createTranslator<Record<string, unknown>, "payroll">({
  locale: "hi",
  messages: hiMessages,
  namespace: "payroll",
});

const componentFixture: SalaryComponent = {
  id: "comp-1",
  name: "House Rent Allowance",
  type: "EARNING",
  calculationType: "PERCENTAGE",
  fixedAmountCents: 0,
  percentage: 10,
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-05T00:00:00.000Z",
};

const fixedComponentFixture: SalaryComponent = {
  id: "comp-2",
  name: "Health Insurance",
  type: "DEDUCTION",
  calculationType: "FIXED",
  fixedAmountCents: 12550,
  percentage: null,
  isActive: false,
  createdAt: "2026-01-02T00:00:00.000Z",
  updatedAt: "2026-01-06T00:00:00.000Z",
};

const salaryFixture: EmployeeSalary = {
  id: "sal-1",
  employeeId: "emp-1",
  employee: {
    id: "emp-1",
    employeeCode: "EMP-001",
    firstName: "Ayesha",
    lastName: "Rahman",
    fullName: "Ayesha Rahman",
    departmentId: "dep-1",
    employmentStatus: "ACTIVE",
    department: { id: "dep-1", name: "Engineering" },
  },
  baseSalaryCents: 450000,
  currency: "USD",
  effectiveFrom: "2026-01-01",
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

describe("payroll config", () => {
  it("defines bounds, filter helpers and year lists", () => {
    expect(PAYROLL_PAGE_SIZE).toBe(10);
    expect(SALARY_COMPONENT_NAME_MIN_LENGTH).toBe(2);
    expect(SALARY_COMPONENT_NAME_MAX_LENGTH).toBe(100);
    expect(SALARY_COMPONENT_FIXED_MIN_CENTS).toBe(1);
    expect(SALARY_COMPONENT_FIXED_MAX_CENTS).toBe(2_000_000_000);
    expect(SALARY_COMPONENT_PERCENTAGE_MIN).toBe(0.01);
    expect(SALARY_COMPONENT_PERCENTAGE_MAX).toBe(100);
    expect(EMPLOYEE_SALARY_MIN_CENTS).toBe(1);
    expect(EMPLOYEE_SALARY_MAX_CENTS).toBe(2_000_000_000);
    expect(PAYROLL_ALL_YEARS).toBe("all");
    expect(PAYROLL_ALL_MONTHS).toBe("all");

    expect(isPayrollYearFilter("all")).toBe(true);
    expect(isPayrollYearFilter("2026")).toBe(true);
    expect(isPayrollYearFilter("26")).toBe(false);
    expect(isPayrollYearFilter("abcd")).toBe(false);
    expect(isValidPayrollYear("2000")).toBe(true);
    expect(isValidPayrollYear("2100")).toBe(true);
    expect(isValidPayrollYear("1999")).toBe(false);
    expect(isValidPayrollYear("2101")).toBe(false);
    expect(isValidPayrollYear("2026.5")).toBe(false);

    expect(isPayrollMonthFilter("all")).toBe(true);
    expect(isPayrollMonthFilter("1")).toBe(true);
    expect(isPayrollMonthFilter("12")).toBe(true);
    expect(isPayrollMonthFilter("0")).toBe(false);
    expect(isPayrollMonthFilter("13")).toBe(false);
    expect(isPayrollMonthFilter("abc")).toBe(false);

    expect(isPayrollActiveFilter("all")).toBe(true);
    expect(isPayrollActiveFilter("active")).toBe(true);
    expect(isPayrollActiveFilter("inactive")).toBe(true);
    expect(isPayrollActiveFilter("enabled")).toBe(false);

    expect(isSalaryComponentTypeFilter("all")).toBe(true);
    expect(isSalaryComponentTypeFilter("EARNING")).toBe(true);
    expect(isSalaryComponentTypeFilter("DEDUCTION")).toBe(true);
    expect(isSalaryComponentTypeFilter("BONUS")).toBe(false);

    expect(isSalaryComponentSortBy("name")).toBe(true);
    expect(isSalaryComponentSortBy("type")).toBe(false);
    expect(isSalaryComponentSortBy("updatedAt")).toBe(true);
    expect(SALARY_COMPONENT_SORT_BY_VALUES).toEqual(["name", "createdAt", "updatedAt"]);

    expect(isEmployeeSalarySortBy("effectiveFrom")).toBe(true);
    expect(isEmployeeSalarySortBy("baseSalaryCents")).toBe(true);
    expect(isEmployeeSalarySortBy("createdAt")).toBe(true);
    expect(isEmployeeSalarySortBy("updatedAt")).toBe(false);

    expect(getPayrollYears(new Date(2026, 5, 15))).toEqual([
      2027, 2026, 2025, 2024, 2023, 2022,
    ]);
  });

  it("maps status labels and badge variants and normalizes currencies", () => {
    expect(PAYROLL_RUN_STATUS_VALUES).toEqual(["DRAFT", "PROCESSED", "PAID", "CANCELLED"]);
    expect(PAYROLL_RUN_STATUS_BADGE.DRAFT).toBe("warning");
    expect(PAYROLL_RUN_STATUS_BADGE.PROCESSED).toBe("info");
    expect(PAYROLL_RUN_STATUS_BADGE.PAID).toBe("success");
    expect(PAYROLL_RUN_STATUS_BADGE.CANCELLED).toBe("danger");
    expect(PAYSLIP_STATUS_BADGE.DRAFT).toBe("warning");
    expect(PAYSLIP_STATUS_BADGE.ISSUED).toBe("info");
    expect(PAYSLIP_STATUS_BADGE.PAID).toBe("success");
    expect(PAYSLIP_STATUS_KEYS.ISSUED).toBe("payslipStatus.ISSUED");

    expect(normalizeCurrency(" eur ")).toBe("EUR");
    expect(normalizeCurrency("usd")).toBe("USD");
    expect(normalizeCurrency("US")).toBe("USD");
    expect(normalizeCurrency("USDT")).toBe("USD");
    expect(normalizeCurrency(null)).toBe("USD");
    expect(normalizeCurrency(undefined)).toBe("USD");
  });
});

describe("payroll schemas", () => {
  it("validates salary components for fixed and percentage calculations", () => {
    const schema = createSalaryComponentSchema(t);
    const empty = schema.safeParse({
      name: "",
      type: "EARNING",
      calculationType: "FIXED",
      fixedAmount: "",
      percentage: "",
      isActive: true,
    });
    expect(empty.success).toBe(false);
    if (!empty.success) {
      const messages = empty.error.issues.map((issue) => issue.message);
      expect(messages).toContain(enMessages.payroll.validation.nameRequired);
      expect(messages).toContain(enMessages.payroll.validation.fixedAmountRequired);
    }

    expect(
      schema.safeParse({
        name: "A",
        type: "EARNING",
        calculationType: "FIXED",
        fixedAmount: "10",
        percentage: "",
        isActive: true,
      }).success,
    ).toBe(false);

    expect(
      schema.safeParse({
        name: "A".repeat(SALARY_COMPONENT_NAME_MAX_LENGTH + 1),
        type: "EARNING",
        calculationType: "FIXED",
        fixedAmount: "10",
        percentage: "",
        isActive: true,
      }).success,
    ).toBe(false);

    expect(
      schema.safeParse({
        name: "Bonus",
        type: "EARNING",
        calculationType: "FIXED",
        fixedAmount: "0",
        percentage: "",
        isActive: true,
      }).success,
    ).toBe(false);

    expect(
      schema.safeParse({
        name: "Bonus",
        type: "EARNING",
        calculationType: "FIXED",
        fixedAmount: "1.234",
        percentage: "",
        isActive: true,
      }).success,
    ).toBe(false);

    expect(
      schema.safeParse({
        name: "Bonus",
        type: "EARNING",
        calculationType: "FIXED",
        fixedAmount: "10.50",
        percentage: "",
        isActive: true,
      }).success,
    ).toBe(true);

    expect(
      schema.safeParse({
        name: "Tax",
        type: "DEDUCTION",
        calculationType: "PERCENTAGE",
        fixedAmount: "",
        percentage: "",
        isActive: true,
      }).success,
    ).toBe(false);

    expect(
      schema.safeParse({
        name: "Tax",
        type: "DEDUCTION",
        calculationType: "PERCENTAGE",
        fixedAmount: "",
        percentage: "0",
        isActive: true,
      }).success,
    ).toBe(false);

    expect(
      schema.safeParse({
        name: "Tax",
        type: "DEDUCTION",
        calculationType: "PERCENTAGE",
        fixedAmount: "",
        percentage: "100.01",
        isActive: true,
      }).success,
    ).toBe(false);

    expect(
      schema.safeParse({
        name: "Tax",
        type: "DEDUCTION",
        calculationType: "PERCENTAGE",
        fixedAmount: "",
        percentage: "12.5",
        isActive: true,
      }).success,
    ).toBe(true);
  });

  it("validates employee salary forms with currency and date checks", () => {
    const schema = createEmployeeSalarySchema(t);
    const empty = schema.safeParse({
      employeeId: "",
      baseSalary: "",
      currency: "",
      effectiveFrom: "",
      isActive: true,
    });
    expect(empty.success).toBe(false);
    if (!empty.success) {
      const messages = empty.error.issues.map((issue) => issue.message);
      expect(messages).toContain(enMessages.payroll.validation.employeeRequired);
      expect(messages).toContain(enMessages.payroll.validation.baseSalaryRequired);
      expect(messages).toContain(enMessages.payroll.validation.currencyRequired);
      expect(messages).toContain(enMessages.payroll.validation.effectiveFromRequired);
    }

    expect(
      schema.safeParse({
        employeeId: "emp-1",
        baseSalary: "0",
        currency: "USD",
        effectiveFrom: "2026-01-01",
        isActive: true,
      }).success,
    ).toBe(false);

    expect(
      schema.safeParse({
        employeeId: "emp-1",
        baseSalary: "4500.123",
        currency: "USD",
        effectiveFrom: "2026-01-01",
        isActive: true,
      }).success,
    ).toBe(false);

    expect(
      schema.safeParse({
        employeeId: "emp-1",
        baseSalary: "4500",
        currency: "US",
        effectiveFrom: "2026-01-01",
        isActive: true,
      }).success,
    ).toBe(false);

    expect(
      schema.safeParse({
        employeeId: "emp-1",
        baseSalary: "4500",
        currency: "usd",
        effectiveFrom: "2026-02-30",
        isActive: true,
      }).success,
    ).toBe(false);

    const valid = schema.safeParse({
      employeeId: " emp-1 ",
      baseSalary: "4500.50",
      currency: " usd ",
      effectiveFrom: "2026-01-15",
      isActive: true,
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.currency).toBe("USD");
      expect(valid.data.employeeId).toBe("emp-1");
    }
  });
});

describe("payroll utils", () => {
  it("validates date-only strings", () => {
    expect(isValidDateOnly("2026-01-01")).toBe(true);
    expect(isValidDateOnly("2024-02-29")).toBe(true);
    expect(isValidDateOnly("2025-02-29")).toBe(false);
    expect(isValidDateOnly("2026-13-01")).toBe(false);
    expect(isValidDateOnly("2026-1-1")).toBe(false);
    expect(isValidDateOnly("not-a-date")).toBe(false);
  });

  it("converts salary components between forms, fixtures and API inputs", () => {
    expect(salaryComponentToFormValues(null)).toEqual(EMPTY_SALARY_COMPONENT_FORM_VALUES);
    expect(salaryComponentToFormValues(componentFixture)).toEqual({
      name: "House Rent Allowance",
      type: "EARNING",
      calculationType: "PERCENTAGE",
      fixedAmount: "",
      percentage: "10",
      isActive: true,
    });
    expect(salaryComponentToFormValues(fixedComponentFixture)).toEqual({
      name: "Health Insurance",
      type: "DEDUCTION",
      calculationType: "FIXED",
      fixedAmount: "125.50",
      percentage: "",
      isActive: false,
    });

    expect(
      salaryComponentFormValuesToInput({
        name: "  Bonus  ",
        type: "EARNING",
        calculationType: "FIXED",
        fixedAmount: "1,500.25",
        percentage: "50",
        isActive: true,
      }),
    ).toEqual({
      name: "Bonus",
      type: "EARNING",
      calculationType: "FIXED",
      fixedAmountCents: 150025,
      percentage: null,
      isActive: true,
    });

    expect(
      salaryComponentFormValuesToInput({
        name: "Tax",
        type: "DEDUCTION",
        calculationType: "PERCENTAGE",
        fixedAmount: "100",
        percentage: " 12.5 ",
        isActive: false,
      }),
    ).toEqual({
      name: "Tax",
      type: "DEDUCTION",
      calculationType: "PERCENTAGE",
      fixedAmountCents: 0,
      percentage: 12.5,
      isActive: false,
    });
  });

  it("converts employee salaries between forms, fixtures and API inputs", () => {
    expect(defaultEmployeeSalaryFormValues("eur")).toEqual({
      ...EMPTY_EMPLOYEE_SALARY_FORM_VALUES,
      currency: "EUR",
    });
    expect(employeeSalaryToFormValues(null)).toEqual(EMPTY_EMPLOYEE_SALARY_FORM_VALUES);
    expect(employeeSalaryToFormValues(salaryFixture)).toEqual({
      employeeId: "emp-1",
      baseSalary: "4500.00",
      currency: "USD",
      effectiveFrom: "2026-01-01",
      isActive: true,
    });
    expect(
      employeeSalaryFormValuesToInput({
        employeeId: "emp-1",
        baseSalary: " 3200.5 ",
        currency: " eur ",
        effectiveFrom: " 2026-03-01 ",
        isActive: false,
      }),
    ).toEqual({
      baseSalaryCents: 320050,
      currency: "EUR",
      effectiveFrom: "2026-03-01",
      isActive: false,
    });
  });

  it("builds list queries from filters and omits empty values", () => {
    expect(
      buildSalaryComponentListQuery({
        page: 0,
        search: "   ",
        typeFilter: "all",
        activeFilter: "all",
        sortBy: "name",
        sortOrder: "asc",
      }),
    ).toEqual({ page: 1, limit: 10, sortBy: "name", sortOrder: "asc" });

    expect(
      buildSalaryComponentListQuery({
        page: 2,
        search: " rent ",
        typeFilter: "EARNING",
        activeFilter: "active",
        sortBy: "updatedAt",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 2,
      limit: 10,
      search: "rent",
      type: "EARNING",
      isActive: true,
      sortBy: "updatedAt",
      sortOrder: "desc",
    });

    expect(
      buildEmployeeSalaryListQuery({
        page: 1,
        search: "",
        departmentId: "",
        activeFilter: "inactive",
        sortBy: "effectiveFrom",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 1,
      limit: 10,
      isActive: false,
      sortBy: "effectiveFrom",
      sortOrder: "desc",
    });

    expect(
      buildEmployeeSalaryListQuery({
        page: 3,
        search: " Ayesha ",
        departmentId: " dep-1 ",
        activeFilter: "all",
        sortBy: "baseSalaryCents",
        sortOrder: "asc",
      }),
    ).toEqual({
      page: 3,
      limit: 10,
      search: "Ayesha",
      departmentId: "dep-1",
      sortBy: "baseSalaryCents",
      sortOrder: "asc",
    });

    expect(
      buildMyPayslipListQuery({
        page: 2,
        yearFilter: "2026",
        monthFilter: "12",
      }),
    ).toEqual({ page: 2, limit: 10, year: 2026, month: 12 });

    expect(
      buildMyPayslipListQuery({
        page: 1,
        yearFilter: "all",
        monthFilter: "all",
      }),
    ).toEqual({ page: 1, limit: 10 });

    expect(buildMyPayslipListQuery({ page: 1, yearFilter: "abc", monthFilter: "99" })).toEqual({
      page: 1,
      limit: 10,
    });

    expect(hasMyPayslipFilters("all", "all")).toBe(false);
    expect(hasMyPayslipFilters("2026", "all")).toBe(true);
    expect(hasMyPayslipFilters("all", "3")).toBe(true);
  });

  it("formats component values and returns invalidation keys", () => {
    expect(formatSalaryComponentValue(fixedComponentFixture, "USD", "en")).toBe(
      formatCents(12550, "USD", "en"),
    );
    expect(formatSalaryComponentValue(componentFixture, "USD", "en")).toBe(
      formatRate(10, "en"),
    );

    expect(getSalaryComponentInvalidationKeys()).toEqual([queryKeys.payroll.componentsAll]);
    expect(getEmployeeSalaryInvalidationKeys()).toEqual([queryKeys.payroll.salariesAll]);
  });
});

describe("payroll error resolution", () => {
  it("maps known error codes in all locales", () => {
    const conflict = new ApiError({
      status: 409,
      code: "SALARY_COMPONENT_NAME_TAKEN",
      message: "Name taken",
    });
    expect(resolvePayrollError(conflict, t)).toBe(
      enMessages.payroll.errors.codes.SALARY_COMPONENT_NAME_TAKEN,
    );
    expect(resolvePayrollError(conflict, tBn)).toBe(
      bnMessages.payroll.errors.codes.SALARY_COMPONENT_NAME_TAKEN,
    );
    expect(resolvePayrollError(conflict, tHi)).toBe(
      hiMessages.payroll.errors.codes.SALARY_COMPONENT_NAME_TAKEN,
    );

    const missing = new ApiError({
      status: 404,
      code: "SALARY_NOT_FOUND",
      message: "No salary",
    });
    expect(resolvePayrollError(missing, t)).toBe(enMessages.payroll.errors.codes.SALARY_NOT_FOUND);

    const profile = new ApiError({
      status: 400,
      code: "EMPLOYEE_PROFILE_REQUIRED",
      message: "Employee profile required",
    });
    expect(resolvePayrollError(profile, t)).toBe(
      enMessages.payroll.errors.codes.EMPLOYEE_PROFILE_REQUIRED,
    );
  });

  it("prefers backend message for unknown codes and localizes network/generic errors", () => {
    const unknown = new ApiError({
      status: 500,
      code: "SOMETHING_ELSE",
      message: "Backend failure detail",
    });
    expect(resolvePayrollError(unknown, t)).toBe("Backend failure detail");

    expect(resolvePayrollError(new NetworkError(), t)).toBe(enMessages.payroll.errors.network);
    expect(resolvePayrollError(new NetworkError(), tBn)).toBe(bnMessages.payroll.errors.network);
    expect(resolvePayrollError(new Error("boom"), tHi)).toBe(hiMessages.payroll.errors.generic);
  });
});
