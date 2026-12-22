import type { LeaveTypeListQuery } from "@/lib/api/leave";

export const LEAVE_TYPE_PAGE_SIZE = 10;
export const LEAVE_TYPE_NAME_MAX_LENGTH = 100;
export const LEAVE_TYPE_CODE_MIN_LENGTH = 2;
export const LEAVE_TYPE_CODE_MAX_LENGTH = 30;
export const LEAVE_TYPE_DESCRIPTION_MAX_LENGTH = 500;
export const LEAVE_TYPE_DEFAULT_DAYS_MIN = 0;
export const LEAVE_TYPE_DEFAULT_DAYS_MAX = 365;
export const LEAVE_TYPE_CODE_PATTERN = /^[A-Za-z0-9_-]+$/;
export const LEAVE_TYPE_DEFAULT_DAYS_PATTERN = /^\d+(\.\d{1,2})?$/;

export const LEAVE_TYPE_SORT_BY_VALUES = [
  "name",
  "code",
  "createdAt",
] as const satisfies readonly NonNullable<LeaveTypeListQuery["sortBy"]>[];

export type LeaveTypeSortBy = (typeof LEAVE_TYPE_SORT_BY_VALUES)[number];

export function isLeaveTypeSortBy(value: string): value is LeaveTypeSortBy {
  return (LEAVE_TYPE_SORT_BY_VALUES as readonly string[]).includes(value);
}

export const LEAVE_TYPE_SORT_KEYS: Record<LeaveTypeSortBy, string> = {
  name: "directory.sort.name",
  code: "directory.sort.code",
  createdAt: "directory.sort.createdAt",
};

export const LEAVE_TYPE_ACTIVE_FILTER_VALUES = ["all", "active", "inactive"] as const;

export type LeaveTypeActiveFilter = (typeof LEAVE_TYPE_ACTIVE_FILTER_VALUES)[number];

export function isLeaveTypeActiveFilter(value: string): value is LeaveTypeActiveFilter {
  return (LEAVE_TYPE_ACTIVE_FILTER_VALUES as readonly string[]).includes(value);
}

export const LEAVE_TYPE_ACTIVE_FILTER_KEYS: Record<LeaveTypeActiveFilter, string> = {
  all: "directory.statusAll",
  active: "directory.statusActive",
  inactive: "directory.statusInactive",
};
