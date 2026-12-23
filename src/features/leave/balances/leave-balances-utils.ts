import type { LeaveBalanceListQuery } from "@/lib/api/leave";
import { queryKeys } from "@/lib/queries/keys";
import type {
  InitializeBalancesInput,
  LeaveBalance,
  UpsertLeaveBalanceInput,
} from "@/types/api";
import { LEAVE_BALANCE_ALL_YEARS, LEAVE_BALANCE_PAGE_SIZE } from "./leave-balances-config";
import type {
  InitializeBalancesFormValues,
  LeaveBalanceFormValues,
} from "./leave-balances-schemas";

export interface LeaveBalanceFilters {
  yearFilter: string;
  employeeId: string;
  leaveTypeId: string;
}

export const EMPTY_LEAVE_BALANCE_FILTERS: LeaveBalanceFilters = {
  yearFilter: LEAVE_BALANCE_ALL_YEARS,
  employeeId: "",
  leaveTypeId: "",
};

export const EMPTY_LEAVE_BALANCE_FORM_VALUES: LeaveBalanceFormValues = {
  employeeId: "",
  leaveTypeId: "",
  year: "",
  allocatedDays: "",
};

export function leaveBalanceToFormValues(
  balance?: LeaveBalance | null,
): LeaveBalanceFormValues {
  return {
    employeeId: balance?.employeeId ?? "",
    leaveTypeId: balance?.leaveTypeId ?? "",
    year: balance ? String(balance.year) : "",
    allocatedDays: balance ? String(balance.allocatedDays) : "",
  };
}

export function leaveBalanceFormValuesToInput(
  values: LeaveBalanceFormValues,
): UpsertLeaveBalanceInput {
  return {
    employeeId: values.employeeId.trim(),
    leaveTypeId: values.leaveTypeId.trim(),
    year: Number(values.year.trim()),
    allocatedDays: Number(values.allocatedDays.trim()),
  };
}

export function emptyInitializeBalancesFormValues(
  year: number,
): InitializeBalancesFormValues {
  return { year: String(year) };
}

export function initializeBalancesFormValuesToInput(
  values: InitializeBalancesFormValues,
): InitializeBalancesInput {
  return { year: Number(values.year.trim()) };
}

export function buildLeaveBalanceListQuery(
  page: number,
  filters: LeaveBalanceFilters,
): LeaveBalanceListQuery {
  const query: LeaveBalanceListQuery = {
    page: Math.max(1, Math.trunc(page)),
    limit: LEAVE_BALANCE_PAGE_SIZE,
  };
  if (filters.yearFilter !== LEAVE_BALANCE_ALL_YEARS) {
    const year = Number(filters.yearFilter);
    if (Number.isInteger(year)) {
      query.year = year;
    }
  }
  const employeeId = filters.employeeId.trim();
  if (employeeId) {
    query.employeeId = employeeId;
  }
  const leaveTypeId = filters.leaveTypeId.trim();
  if (leaveTypeId) {
    query.leaveTypeId = leaveTypeId;
  }
  return query;
}

export function hasLeaveBalanceFilters(filters: LeaveBalanceFilters): boolean {
  return (
    filters.yearFilter !== LEAVE_BALANCE_ALL_YEARS ||
    filters.employeeId.trim() !== "" ||
    filters.leaveTypeId.trim() !== ""
  );
}

/** Root query keys invalidated after leave balance mutations or initialization. */
export function getLeaveBalanceInvalidationKeys(): readonly (readonly unknown[])[] {
  return [queryKeys.leave.balancesAll, queryKeys.analytics.dashboard];
}
