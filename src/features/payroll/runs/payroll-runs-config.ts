import type { PayrollRunListQuery } from "@/lib/api/payroll";
import type { PayrollRunStatus } from "@/types/api";
import { PAYROLL_RUN_STATUS_VALUES } from "../payroll-config";

export const PAYROLL_RUN_SORT_BY_VALUES = [
  "createdAt",
  "year",
  "month",
  "totalNetCents",
] as const satisfies readonly NonNullable<PayrollRunListQuery["sortBy"]>[];

export type PayrollRunSortBy = (typeof PAYROLL_RUN_SORT_BY_VALUES)[number];

export function isPayrollRunSortBy(value: string): value is PayrollRunSortBy {
  return (PAYROLL_RUN_SORT_BY_VALUES as readonly string[]).includes(value);
}

export const PAYROLL_RUN_SORT_KEYS: Record<PayrollRunSortBy, string> = {
  createdAt: "runs.sort.createdAt",
  year: "runs.sort.year",
  month: "runs.sort.month",
  totalNetCents: "runs.sort.totalNetCents",
};

export const PAYROLL_RUN_STATUS_FILTER_VALUES = [
  "all",
  ...PAYROLL_RUN_STATUS_VALUES,
] as const;

export type PayrollRunStatusFilter = (typeof PAYROLL_RUN_STATUS_FILTER_VALUES)[number];

export function isPayrollRunStatusFilter(value: string): value is PayrollRunStatusFilter {
  return (PAYROLL_RUN_STATUS_FILTER_VALUES as readonly string[]).includes(value);
}

export function isPayrollRunStatus(value: string): value is PayrollRunStatus {
  return (PAYROLL_RUN_STATUS_VALUES as readonly string[]).includes(value);
}

export const PAYROLL_RUN_ACTION_VALUES = ["process", "pay", "cancel"] as const;

export type PayrollRunAction = (typeof PAYROLL_RUN_ACTION_VALUES)[number];
