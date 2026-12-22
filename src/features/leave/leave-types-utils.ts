import type { LeaveTypeListQuery } from "@/lib/api/leave";
import type { CreateLeaveTypeInput, LeaveType, SortOrder } from "@/types/api";
import { LEAVE_TYPE_PAGE_SIZE, type LeaveTypeActiveFilter, type LeaveTypeSortBy } from "./leave-types-config";
import type { LeaveTypeFormValues } from "./leave-types-schemas";

export function leaveTypeToFormValues(leaveType?: LeaveType | null): LeaveTypeFormValues {
  return {
    name: leaveType?.name ?? "",
    code: leaveType?.code ?? "",
    defaultAnnualDays: String(leaveType?.defaultAnnualDays ?? 0),
    description: leaveType?.description ?? "",
    isPaid: leaveType?.isPaid ?? true,
    requiresApproval: leaveType?.requiresApproval ?? true,
    isActive: leaveType?.isActive ?? true,
  };
}

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function formValuesToLeaveTypeInput(values: LeaveTypeFormValues): CreateLeaveTypeInput {
  return {
    name: values.name.trim(),
    code: values.code.trim().toUpperCase(),
    description: blankToNull(values.description),
    defaultAnnualDays: Number(values.defaultAnnualDays.trim()),
    isPaid: values.isPaid,
    requiresApproval: values.requiresApproval,
    isActive: values.isActive,
  };
}

export function formValuesToUpdateLeaveTypeInput(
  values: LeaveTypeFormValues,
): Partial<CreateLeaveTypeInput> {
  return formValuesToLeaveTypeInput(values);
}

export function buildLeaveTypeListQuery(options: {
  page: number;
  search: string;
  activeFilter: LeaveTypeActiveFilter;
  sortBy: LeaveTypeSortBy;
  sortOrder: SortOrder;
}): LeaveTypeListQuery {
  const trimmedSearch = options.search.trim();
  return {
    page: options.page,
    limit: LEAVE_TYPE_PAGE_SIZE,
    ...(trimmedSearch ? { search: trimmedSearch } : {}),
    ...(options.activeFilter === "all" ? {} : { isActive: options.activeFilter === "active" }),
    sortBy: options.sortBy,
    sortOrder: options.sortOrder,
  };
}
