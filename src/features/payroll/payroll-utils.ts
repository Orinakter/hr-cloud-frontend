import type {
  MyPayslipsQuery,
  SalaryComponentListQuery,
  SalaryListQuery,
} from "@/lib/api/payroll";
import { queryKeys } from "@/lib/queries/keys";
import {
  centsToAmountInput,
  formatCents,
  formatRate,
  parseAmountToCents,
} from "@/lib/utils/format";
import type {
  CreateSalaryComponentInput,
  EmployeeSalary,
  SalaryComponent,
  SortOrder,
  UpsertSalaryInput,
} from "@/types/api";
import {
  EMPLOYEE_SALARY_MAX_AMOUNT,
  EMPLOYEE_SALARY_MIN_AMOUNT,
  PAYROLL_ALL_MONTHS,
  PAYROLL_ALL_YEARS,
  PAYROLL_PAGE_SIZE,
  SALARY_COMPONENT_FIXED_MAX_AMOUNT,
  SALARY_COMPONENT_FIXED_MIN_AMOUNT,
  SALARY_DATE_ONLY_PATTERN,
  normalizeCurrency,
  type EmployeeSalarySortBy,
  type PayrollActiveFilter,
  type SalaryComponentSortBy,
  type SalaryComponentTypeFilter,
} from "./payroll-config";
import type {
  EmployeeSalaryFormValues,
  SalaryComponentFormValues,
} from "./payroll-schemas";

export const PAYROLL_EMPLOYEE_OPTIONS_QUERY = {
  page: 1,
  limit: 100,
  sortBy: "firstName",
  sortOrder: "asc",
} as const;

export const PAYROLL_DEPARTMENT_OPTIONS_QUERY = {
  page: 1,
  limit: 100,
  sortBy: "name",
  sortOrder: "asc",
} as const;

export const EMPTY_SALARY_COMPONENT_FORM_VALUES: SalaryComponentFormValues = {
  name: "",
  type: "EARNING",
  calculationType: "FIXED",
  fixedAmount: "",
  percentage: "",
  isActive: true,
};

export const EMPTY_EMPLOYEE_SALARY_FORM_VALUES: EmployeeSalaryFormValues = {
  employeeId: "",
  baseSalary: "",
  currency: "USD",
  effectiveFrom: "",
  isActive: true,
};

export function isValidDateOnly(value: string): boolean {
  if (!SALARY_DATE_ONLY_PATTERN.test(value)) {
    return false;
  }
  const [yearText, monthText, dayText] = value.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function salaryComponentToFormValues(
  component?: SalaryComponent | null,
): SalaryComponentFormValues {
  if (!component) {
    return { ...EMPTY_SALARY_COMPONENT_FORM_VALUES };
  }
  return {
    name: component.name,
    type: component.type,
    calculationType: component.calculationType,
    fixedAmount:
      component.calculationType === "FIXED"
        ? centsToAmountInput(component.fixedAmountCents)
        : "",
    percentage:
      component.calculationType === "PERCENTAGE" && component.percentage !== null
        ? String(component.percentage)
        : "",
    isActive: component.isActive,
  };
}

export function salaryComponentFormValuesToInput(
  values: SalaryComponentFormValues,
): CreateSalaryComponentInput {
  const isFixed = values.calculationType === "FIXED";
  const fixedCents = isFixed ? parseAmountToCents(values.fixedAmount) : 0;
  const percentage = isFixed ? null : Number(values.percentage.trim());
  return {
    name: values.name.trim(),
    type: values.type,
    calculationType: values.calculationType,
    fixedAmountCents: fixedCents ?? 0,
    percentage,
    isActive: values.isActive,
  };
}

export function defaultEmployeeSalaryFormValues(
  currency?: string | null,
): EmployeeSalaryFormValues {
  return {
    ...EMPTY_EMPLOYEE_SALARY_FORM_VALUES,
    currency: normalizeCurrency(currency),
  };
}

export function employeeSalaryToFormValues(
  salary?: EmployeeSalary | null,
): EmployeeSalaryFormValues {
  if (!salary) {
    return { ...EMPTY_EMPLOYEE_SALARY_FORM_VALUES };
  }
  return {
    employeeId: salary.employeeId,
    baseSalary: centsToAmountInput(salary.baseSalaryCents),
    currency: salary.currency,
    effectiveFrom: salary.effectiveFrom,
    isActive: salary.isActive,
  };
}

export function employeeSalaryFormValuesToInput(
  values: EmployeeSalaryFormValues,
): UpsertSalaryInput {
  const cents = parseAmountToCents(values.baseSalary);
  return {
    baseSalaryCents: cents ?? 0,
    currency: values.currency.trim().toUpperCase(),
    effectiveFrom: values.effectiveFrom.trim(),
    isActive: values.isActive,
  };
}

export function buildSalaryComponentListQuery(options: {
  page: number;
  search: string;
  typeFilter: SalaryComponentTypeFilter;
  activeFilter: PayrollActiveFilter;
  sortBy: SalaryComponentSortBy;
  sortOrder: SortOrder;
}): SalaryComponentListQuery {
  const trimmedSearch = options.search.trim();
  const query: SalaryComponentListQuery = {
    page: Math.max(1, Math.trunc(options.page)),
    limit: PAYROLL_PAGE_SIZE,
    sortBy: options.sortBy,
    sortOrder: options.sortOrder,
  };
  if (trimmedSearch) {
    query.search = trimmedSearch;
  }
  if (options.typeFilter !== "all") {
    query.type = options.typeFilter;
  }
  if (options.activeFilter !== "all") {
    query.isActive = options.activeFilter === "active";
  }
  return query;
}

export function buildEmployeeSalaryListQuery(options: {
  page: number;
  search: string;
  departmentId: string;
  activeFilter: PayrollActiveFilter;
  sortBy: EmployeeSalarySortBy;
  sortOrder: SortOrder;
}): SalaryListQuery {
  const trimmedSearch = options.search.trim();
  const query: SalaryListQuery = {
    page: Math.max(1, Math.trunc(options.page)),
    limit: PAYROLL_PAGE_SIZE,
    sortBy: options.sortBy,
    sortOrder: options.sortOrder,
  };
  if (trimmedSearch) {
    query.search = trimmedSearch;
  }
  const departmentId = options.departmentId.trim();
  if (departmentId) {
    query.departmentId = departmentId;
  }
  if (options.activeFilter !== "all") {
    query.isActive = options.activeFilter === "active";
  }
  return query;
}

export function buildMyPayslipListQuery(options: {
  page: number;
  yearFilter: string;
  monthFilter: string;
}): MyPayslipsQuery {
  const query: MyPayslipsQuery = {
    page: Math.max(1, Math.trunc(options.page)),
    limit: PAYROLL_PAGE_SIZE,
  };
  if (options.yearFilter !== PAYROLL_ALL_YEARS) {
    const year = Number(options.yearFilter);
    if (Number.isInteger(year)) {
      query.year = year;
    }
  }
  if (options.monthFilter !== PAYROLL_ALL_MONTHS) {
    const month = Number(options.monthFilter);
    if (Number.isInteger(month) && month >= 1 && month <= 12) {
      query.month = month;
    }
  }
  return query;
}

export function hasMyPayslipFilters(yearFilter: string, monthFilter: string): boolean {
  return yearFilter !== PAYROLL_ALL_YEARS || monthFilter !== PAYROLL_ALL_MONTHS;
}

export function formatSalaryComponentValue(
  component: Pick<SalaryComponent, "calculationType" | "fixedAmountCents" | "percentage">,
  currency: string,
  locale: string,
): string {
  if (component.calculationType === "FIXED") {
    return formatCents(component.fixedAmountCents, currency, locale);
  }
  return formatRate(component.percentage, locale);
}

export function componentBounds() {
  return {
    fixedMin: SALARY_COMPONENT_FIXED_MIN_AMOUNT,
    fixedMax: SALARY_COMPONENT_FIXED_MAX_AMOUNT,
    salaryMin: EMPLOYEE_SALARY_MIN_AMOUNT,
    salaryMax: EMPLOYEE_SALARY_MAX_AMOUNT,
  };
}

/** Root query keys invalidated after salary component mutations. */
export function getSalaryComponentInvalidationKeys(): readonly (readonly unknown[])[] {
  return [queryKeys.payroll.componentsAll];
}

/** Root query keys invalidated after employee salary upserts. */
export function getEmployeeSalaryInvalidationKeys(): readonly (readonly unknown[])[] {
  return [queryKeys.payroll.salariesAll];
}
