import type { HolidayListQuery } from "@/lib/api/shifts-holidays";
import {
  isValidDateValue,
  parseDateValue,
  toDateInputValue,
} from "@/lib/utils/format";
import type { CreateHolidayInput, Holiday, SortOrder } from "@/types/api";
import { HOLIDAY_PAGE_SIZE } from "./holiday-config";
import type { HolidayFilterFormValues, HolidayFormValues } from "./holiday-schemas";

const DATE_INPUT_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface HolidayFilters {
  year: number | null;
  from: string;
  to: string;
}

export const EMPTY_HOLIDAY_FILTERS: HolidayFilters = {
  year: null,
  from: "",
  to: "",
};

export const EMPTY_HOLIDAY_FILTER_FORM_VALUES: HolidayFilterFormValues = {
  year: "",
  from: "",
  to: "",
};

/** Strict `YYYY-MM-DD` date check that rejects rollover dates like 2026-02-30. */
export function isStrictDateOnly(value: string): boolean {
  if (!DATE_INPUT_PATTERN.test(value) || !isValidDateValue(value)) {
    return false;
  }
  return toDateInputValue(parseDateValue(value)) === value;
}

export function holidayToFormValues(holiday?: Holiday | null): HolidayFormValues {
  return {
    name: holiday?.name ?? "",
    date: holiday?.date ?? "",
    description: holiday?.description ?? "",
    isOptional: holiday?.isOptional ?? false,
  };
}

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function formValuesToHolidayInput(values: HolidayFormValues): CreateHolidayInput {
  return {
    name: values.name.trim(),
    date: values.date.trim(),
    description: blankToNull(values.description),
    isOptional: values.isOptional,
  };
}

export function formValuesToUpdateHolidayInput(
  values: HolidayFormValues,
): Partial<CreateHolidayInput> {
  return formValuesToHolidayInput(values);
}

export function filtersToFormValues(filters: HolidayFilters): HolidayFilterFormValues {
  return {
    year: filters.year === null ? "" : String(filters.year),
    from: filters.from,
    to: filters.to,
  };
}

export function formValuesToHolidayFilters(
  values: HolidayFilterFormValues,
): HolidayFilters {
  const trimmedYear = values.year.trim();
  return {
    year: trimmedYear === "" ? null : Number(trimmedYear),
    from: values.from.trim(),
    to: values.to.trim(),
  };
}

export function hasHolidayFilters(searchInput: string, filters: HolidayFilters): boolean {
  return (
    searchInput.trim().length > 0 ||
    filters.year !== null ||
    filters.from.trim().length > 0 ||
    filters.to.trim().length > 0
  );
}

export function buildHolidayListQuery(options: {
  page: number;
  search: string;
  filters: HolidayFilters;
  sortOrder: SortOrder;
}): HolidayListQuery {
  const trimmedSearch = options.search.trim();
  return {
    page: options.page,
    limit: HOLIDAY_PAGE_SIZE,
    ...(trimmedSearch ? { search: trimmedSearch } : {}),
    ...(options.filters.year === null ? {} : { year: options.filters.year }),
    ...(options.filters.from ? { from: options.filters.from } : {}),
    ...(options.filters.to ? { to: options.filters.to } : {}),
    sortOrder: options.sortOrder,
  };
}
