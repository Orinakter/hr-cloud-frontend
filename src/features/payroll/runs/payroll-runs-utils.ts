import type { PayrollRunListQuery } from "@/lib/api/payroll";
import { queryKeys } from "@/lib/queries/keys";
import { toDateInputValue } from "@/lib/utils/format";
import type {
  CreatePayrollRunInput,
  JsonValue,
  PayrollRunStatus,
  SortOrder,
} from "@/types/api";
import {
  PAYROLL_ALL_MONTHS,
  PAYROLL_ALL_YEARS,
  PAYROLL_PAGE_SIZE,
  isValidPayrollYear,
} from "../payroll-config";
import type {
  PayrollRunAction,
  PayrollRunSortBy,
  PayrollRunStatusFilter,
} from "./payroll-runs-config";
import { isPayrollRunStatusFilter } from "./payroll-runs-config";
import type { PayrollRunFormValues } from "./payroll-runs-schemas";

export interface PayrollRunFilters {
  yearFilter: string;
  monthFilter: string;
  statusFilter: PayrollRunStatusFilter;
}

export const EMPTY_PAYROLL_RUN_FILTERS: PayrollRunFilters = {
  yearFilter: PAYROLL_ALL_YEARS,
  monthFilter: PAYROLL_ALL_MONTHS,
  statusFilter: "all",
};

export function defaultPayrollRunFormValues(
  now: Date = new Date(),
): PayrollRunFormValues {
  return {
    month: String(now.getMonth() + 1),
    year: String(now.getFullYear()),
  };
}

export function payrollRunFormValuesToInput(
  values: PayrollRunFormValues,
): CreatePayrollRunInput {
  return {
    month: Number(values.month),
    year: Number(values.year),
  };
}

export function buildPayrollRunListQuery(options: {
  page: number;
  yearFilter: string;
  monthFilter: string;
  statusFilter: PayrollRunStatusFilter;
  sortBy: PayrollRunSortBy;
  sortOrder: SortOrder;
}): PayrollRunListQuery {
  const query: PayrollRunListQuery = {
    page: Math.max(1, Math.trunc(options.page)),
    limit: PAYROLL_PAGE_SIZE,
    sortBy: options.sortBy,
    sortOrder: options.sortOrder,
  };

  if (options.yearFilter !== PAYROLL_ALL_YEARS && isValidPayrollYear(options.yearFilter)) {
    query.year = Number(options.yearFilter.trim());
  }

  if (options.monthFilter !== PAYROLL_ALL_MONTHS) {
    const month = Number(options.monthFilter);
    if (Number.isInteger(month) && month >= 1 && month <= 12) {
      query.month = month;
    }
  }

  if (options.statusFilter !== "all" && isPayrollRunStatusFilter(options.statusFilter)) {
    query.status = options.statusFilter;
  }

  return query;
}

export function hasPayrollRunFilters(filters: PayrollRunFilters): boolean {
  return (
    filters.yearFilter !== PAYROLL_ALL_YEARS ||
    filters.monthFilter !== PAYROLL_ALL_MONTHS ||
    filters.statusFilter !== "all"
  );
}

/** Lifecycle actions that the backend allows for a run in the given status. */
export function getAvailablePayrollRunActions(
  status: PayrollRunStatus,
): PayrollRunAction[] {
  if (status === "DRAFT") {
    return ["process", "cancel"];
  }
  if (status === "PROCESSED") {
    return ["pay", "cancel"];
  }
  return [];
}

/** Root query keys invalidated after payroll run create/lifecycle mutations. */
export function getPayrollRunInvalidationKeys(): readonly (readonly unknown[])[] {
  return [
    queryKeys.payroll.runsAll,
    queryKeys.payroll.summaryAll,
    queryKeys.payroll.payslipsAll,
    queryKeys.analytics.payrollAll,
    queryKeys.analytics.dashboard,
  ];
}

export interface PayslipBreakdownItem {
  id: string;
  name: string;
  amountCents: number;
  calculationType: string | null;
  componentId: string | null;
}

export interface ParsedPayslipBreakdown {
  basicSalaryCents: number | null;
  earnings: PayslipBreakdownItem[];
  deductions: PayslipBreakdownItem[];
  hasDetails: boolean;
}

function isJsonObject(
  value: JsonValue,
): value is { [key: string]: JsonValue } {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseBreakdownItem(
  value: JsonValue,
  index: number,
  section: "earning" | "deduction",
): PayslipBreakdownItem | null {
  if (!isJsonObject(value)) {
    return null;
  }
  const name = value.name;
  const amountCents = value.amountCents;
  if (
    typeof name !== "string" ||
    name.trim() === "" ||
    typeof amountCents !== "number" ||
    !Number.isInteger(amountCents) ||
    amountCents < 0
  ) {
    return null;
  }
  const componentId =
    typeof value.componentId === "string" && value.componentId.trim() !== ""
      ? value.componentId
      : null;
  const calculationType =
    typeof value.calculationType === "string" && value.calculationType.trim() !== ""
      ? value.calculationType
      : null;
  return {
    id: `${section}-${componentId ?? "item"}-${index}`,
    name: name.trim(),
    amountCents,
    calculationType,
    componentId,
  };
}

function parseBreakdownItems(
  value: JsonValue | undefined,
  section: "earning" | "deduction",
): PayslipBreakdownItem[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const items: PayslipBreakdownItem[] = [];
  value.forEach((entry, index) => {
    const parsed = parseBreakdownItem(entry, index, section);
    if (parsed) {
      items.push(parsed);
    }
  });
  return items;
}

/**
 * Safely parses the runtime `Payslip.breakdown` JSON value without fabricating
 * missing details. Only well-formed earnings/deduction entries are exposed.
 */
export function parsePayslipBreakdown(breakdown: JsonValue): ParsedPayslipBreakdown {
  if (!isJsonObject(breakdown)) {
    return { basicSalaryCents: null, earnings: [], deductions: [], hasDetails: false };
  }
  const rawBasic = breakdown.basicSalaryCents;
  const basicSalaryCents =
    typeof rawBasic === "number" && Number.isInteger(rawBasic) && rawBasic >= 0
      ? rawBasic
      : null;
  const earnings = parseBreakdownItems(breakdown.earnings, "earning");
  const deductions = parseBreakdownItems(breakdown.deductions, "deduction");
  return {
    basicSalaryCents,
    earnings,
    deductions,
    hasDetails: earnings.length > 0 || deductions.length > 0,
  };
}

/** Default payroll analytics range: January 1 of the current year through today. */
export function defaultPayrollAnalyticsRange(
  now: Date = new Date(),
): { from: string; to: string } {
  return {
    from: toDateInputValue(new Date(now.getFullYear(), 0, 1)),
    to: toDateInputValue(now),
  };
}
