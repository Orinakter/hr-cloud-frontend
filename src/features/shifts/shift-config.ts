import type { ShiftListQuery } from "@/lib/api/shifts-holidays";
import { WEEKDAYS } from "@/features/onboarding/onboarding-config";

export const SHIFT_PAGE_SIZE = 10;

/** Matches the backend `timeOfDaySchema` (24-hour HH:mm). */
export const TIME_OF_DAY_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const SHIFT_BREAK_MAX_MINUTES = 240;
export const SHIFT_GRACE_MAX_MINUTES = 120;
export const SHIFT_DEFAULT_WORKING_DAYS: readonly number[] = [1, 2, 3, 4, 5];
export const SHIFT_WORKING_DAY_VALUES: readonly number[] = WEEKDAYS;

export const SHIFT_SORT_BY_VALUES = [
  "name",
  "createdAt",
  "updatedAt",
] as const satisfies readonly NonNullable<ShiftListQuery["sortBy"]>[];

export type ShiftSortBy = (typeof SHIFT_SORT_BY_VALUES)[number];

export function isShiftSortBy(value: string): value is ShiftSortBy {
  return (SHIFT_SORT_BY_VALUES as readonly string[]).includes(value);
}

export const SHIFT_SORT_KEYS: Record<ShiftSortBy, string> = {
  name: "directory.sort.name",
  createdAt: "directory.sort.createdAt",
  updatedAt: "directory.sort.updatedAt",
};

export const SHIFT_ACTIVE_FILTER_VALUES = ["all", "active", "inactive"] as const;

export type ShiftActiveFilter = (typeof SHIFT_ACTIVE_FILTER_VALUES)[number];

export function isShiftActiveFilter(value: string): value is ShiftActiveFilter {
  return (SHIFT_ACTIVE_FILTER_VALUES as readonly string[]).includes(value);
}

export const SHIFT_ACTIVE_FILTER_KEYS: Record<ShiftActiveFilter, string> = {
  all: "directory.statusAll",
  active: "directory.statusActive",
  inactive: "directory.statusInactive",
};
