import type { SalaryComponentListQuery } from "@/lib/api/payroll";
import type {
  CalculationType,
  PayrollRunStatus,
  PayslipStatus,
  SalaryComponentType,
  SortOrder,
} from "@/types/api";

export const PAYROLL_PAGE_SIZE = 10;
export const PAYROLL_YEAR_MIN = 2000;
export const PAYROLL_YEAR_MAX = 2100;
export const PAYROLL_PAST_YEARS = 4;
export const PAYROLL_FUTURE_YEARS = 1;
export const PAYROLL_ALL_YEARS = "all";
export const PAYROLL_ALL_MONTHS = "all";
export const PAYROLL_YEAR_PATTERN = /^\d{4}$/;

export const SALARY_COMPONENT_NAME_MIN_LENGTH = 2;
export const SALARY_COMPONENT_NAME_MAX_LENGTH = 100;
export const SALARY_COMPONENT_FIXED_MIN_CENTS = 1;
export const SALARY_COMPONENT_FIXED_MAX_CENTS = 2_000_000_000;
export const SALARY_COMPONENT_PERCENTAGE_MIN = 0.01;
export const SALARY_COMPONENT_PERCENTAGE_MAX = 100;
export const SALARY_COMPONENT_PERCENTAGE_PATTERN = /^\d+(\.\d{1,2})?$/;
export const SALARY_COMPONENT_FIXED_MAX_AMOUNT = "20000000.00";
export const SALARY_COMPONENT_FIXED_MIN_AMOUNT = "0.01";

export const EMPLOYEE_SALARY_MIN_CENTS = 1;
export const EMPLOYEE_SALARY_MAX_CENTS = 2_000_000_000;
export const EMPLOYEE_SALARY_MIN_AMOUNT = "0.01";
export const EMPLOYEE_SALARY_MAX_AMOUNT = "20000000.00";
export const SALARY_CURRENCY_PATTERN = /^[A-Z]{3}$/;
export const SALARY_DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const SALARY_COMPONENT_TYPE_VALUES = [
  "EARNING",
  "DEDUCTION",
] as const satisfies readonly SalaryComponentType[];

export const CALCULATION_TYPE_VALUES = [
  "FIXED",
  "PERCENTAGE",
] as const satisfies readonly CalculationType[];

export const PAYROLL_ACTIVE_FILTER_VALUES = ["all", "active", "inactive"] as const;

export type PayrollActiveFilter = (typeof PAYROLL_ACTIVE_FILTER_VALUES)[number];

export function isPayrollActiveFilter(value: string): value is PayrollActiveFilter {
  return (PAYROLL_ACTIVE_FILTER_VALUES as readonly string[]).includes(value);
}

export const PAYROLL_ACTIVE_FILTER_KEYS: Record<PayrollActiveFilter, string> = {
  all: "statusFilter.all",
  active: "statusFilter.active",
  inactive: "statusFilter.inactive",
};

export const SALARY_COMPONENT_TYPE_FILTER_VALUES = [
  "all",
  "EARNING",
  "DEDUCTION",
] as const;

export type SalaryComponentTypeFilter = (typeof SALARY_COMPONENT_TYPE_FILTER_VALUES)[number];

export function isSalaryComponentTypeFilter(
  value: string,
): value is SalaryComponentTypeFilter {
  return (SALARY_COMPONENT_TYPE_FILTER_VALUES as readonly string[]).includes(value);
}

export const SALARY_COMPONENT_TYPE_FILTER_KEYS: Record<SalaryComponentTypeFilter, string> = {
  all: "components.typeAll",
  EARNING: "components.typeEarning",
  DEDUCTION: "components.typeDeduction",
};

export const SALARY_COMPONENT_SORT_BY_VALUES = [
  "name",
  "createdAt",
  "updatedAt",
] as const satisfies readonly NonNullable<SalaryComponentListQuery["sortBy"]>[];

export type SalaryComponentSortBy = (typeof SALARY_COMPONENT_SORT_BY_VALUES)[number];

export function isSalaryComponentSortBy(value: string): value is SalaryComponentSortBy {
  return (SALARY_COMPONENT_SORT_BY_VALUES as readonly string[]).includes(value);
}

export const SALARY_COMPONENT_SORT_KEYS: Record<SalaryComponentSortBy, string> = {
  name: "components.sort.name",
  createdAt: "components.sort.createdAt",
  updatedAt: "components.sort.updatedAt",
};

export const EMPLOYEE_SALARY_SORT_BY_VALUES = [
  "effectiveFrom",
  "baseSalaryCents",
  "createdAt",
] as const;

export type EmployeeSalarySortBy = (typeof EMPLOYEE_SALARY_SORT_BY_VALUES)[number];

export function isEmployeeSalarySortBy(value: string): value is EmployeeSalarySortBy {
  return (EMPLOYEE_SALARY_SORT_BY_VALUES as readonly string[]).includes(value);
}

export const EMPLOYEE_SALARY_SORT_KEYS: Record<EmployeeSalarySortBy, string> = {
  effectiveFrom: "salaries.sort.effectiveFrom",
  baseSalaryCents: "salaries.sort.baseSalaryCents",
  createdAt: "salaries.sort.createdAt",
};

export function isSortOrder(value: string): value is SortOrder {
  return value === "asc" || value === "desc";
}

export function getPayrollYears(reference: Date = new Date()): number[] {
  const currentYear = reference.getFullYear();
  const years: number[] = [];
  for (
    let year = currentYear + PAYROLL_FUTURE_YEARS;
    year >= currentYear - PAYROLL_PAST_YEARS;
    year -= 1
  ) {
    years.push(year);
  }
  return years;
}

export function isPayrollYearFilter(value: string): boolean {
  return value === PAYROLL_ALL_YEARS || PAYROLL_YEAR_PATTERN.test(value);
}

export function isValidPayrollYear(value: string): boolean {
  const trimmed = value.trim();
  if (!PAYROLL_YEAR_PATTERN.test(trimmed)) {
    return false;
  }
  const year = Number(trimmed);
  return (
    Number.isInteger(year) &&
    year >= PAYROLL_YEAR_MIN &&
    year <= PAYROLL_YEAR_MAX
  );
}

export function isPayrollMonthFilter(value: string): boolean {
  if (value === PAYROLL_ALL_MONTHS) {
    return true;
  }
  if (!/^\d{1,2}$/.test(value)) {
    return false;
  }
  const month = Number(value);
  return Number.isInteger(month) && month >= 1 && month <= 12;
}

export const PAYROLL_RUN_STATUS_VALUES = [
  "DRAFT",
  "PROCESSED",
  "PAID",
  "CANCELLED",
] as const satisfies readonly PayrollRunStatus[];

export const PAYROLL_RUN_STATUS_KEYS: Record<PayrollRunStatus, string> = {
  DRAFT: "overview.byStatus.DRAFT",
  PROCESSED: "overview.byStatus.PROCESSED",
  PAID: "overview.byStatus.PAID",
  CANCELLED: "overview.byStatus.CANCELLED",
};

export type StatusBadgeVariant = "success" | "warning" | "danger" | "muted" | "info";

export const PAYROLL_RUN_STATUS_BADGE: Record<PayrollRunStatus, StatusBadgeVariant> = {
  DRAFT: "warning",
  PROCESSED: "info",
  PAID: "success",
  CANCELLED: "danger",
};

export const PAYSLIP_STATUS_KEYS: Record<PayslipStatus, string> = {
  DRAFT: "payslipStatus.DRAFT",
  ISSUED: "payslipStatus.ISSUED",
  PAID: "payslipStatus.PAID",
};

export const PAYSLIP_STATUS_BADGE: Record<PayslipStatus, StatusBadgeVariant> = {
  DRAFT: "warning",
  ISSUED: "info",
  PAID: "success",
};

export function normalizeCurrency(value: string | null | undefined): string {
  if (!value) {
    return "USD";
  }
  const normalized = value.trim().toUpperCase();
  return SALARY_CURRENCY_PATTERN.test(normalized) ? normalized : "USD";
}
