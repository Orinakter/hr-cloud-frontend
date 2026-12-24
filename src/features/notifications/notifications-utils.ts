import type { NotificationListQuery, SortOrder } from "@/types/api";
import {
  isValidDateValue,
  parseDateValue,
  toDateInputValue,
} from "@/lib/utils/format";
import {
  NOTIFICATIONS_PAGE_SIZE,
  type NotificationSortBy,
  type NotificationUnreadFilter,
} from "./notifications-config";
import type { NotificationFilterFormValues } from "./notifications-schemas";

const DATE_INPUT_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface NotificationFilters {
  type: string;
  from: string;
  to: string;
}

export const EMPTY_NOTIFICATION_FILTERS: NotificationFilters = {
  type: "",
  from: "",
  to: "",
};

export const EMPTY_NOTIFICATION_FILTER_FORM_VALUES: NotificationFilterFormValues = {
  type: "",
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

export interface NotificationListFilterInput {
  search: string;
  unreadFilter: NotificationUnreadFilter;
  filters: NotificationFilters;
}

export interface NotificationListQueryInput extends NotificationListFilterInput {
  page: number;
  sortBy: NotificationSortBy;
  sortOrder: SortOrder;
}

export function buildNotificationListQuery(
  input: NotificationListQueryInput,
): NotificationListQuery {
  const page =
    Number.isFinite(input.page) && input.page >= 1
      ? Math.floor(input.page)
      : 1;
  const search = input.search.trim();
  const type = input.filters.type.trim();
  const from = input.filters.from.trim();
  const to = input.filters.to.trim();
  return {
    page,
    limit: NOTIFICATIONS_PAGE_SIZE,
    ...(input.unreadFilter === "unread"
      ? { unreadOnly: true }
      : input.unreadFilter === "read"
        ? { unreadOnly: false }
        : {}),
    ...(type ? { type } : {}),
    ...(search ? { search } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    sortBy: input.sortBy,
    sortOrder: input.sortOrder,
  };
}

export function hasNotificationFilters(
  input: NotificationListFilterInput,
): boolean {
  return (
    input.search.trim().length > 0 ||
    input.unreadFilter !== "all" ||
    input.filters.type.trim().length > 0 ||
    input.filters.from.trim().length > 0 ||
    input.filters.to.trim().length > 0
  );
}

export function formValuesToNotificationFilters(
  values: NotificationFilterFormValues,
): NotificationFilters {
  return {
    type: values.type.trim(),
    from: values.from.trim(),
    to: values.to.trim(),
  };
}

export function notificationFiltersToFormValues(
  filters: NotificationFilters,
): NotificationFilterFormValues {
  return {
    type: filters.type,
    from: filters.from,
    to: filters.to,
  };
}
