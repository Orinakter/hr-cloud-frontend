import type { NotificationListQuery, SortOrder } from "@/types/api";

export const NOTIFICATIONS_PAGE_SIZE = 10;
export const NOTIFICATION_SEARCH_MAX_LENGTH = 150;
export const NOTIFICATION_TYPE_MAX_LENGTH = 100;

export const NOTIFICATION_UNREAD_FILTER_VALUES = [
  "all",
  "unread",
  "read",
] as const;

export type NotificationUnreadFilter =
  (typeof NOTIFICATION_UNREAD_FILTER_VALUES)[number];

export function isNotificationUnreadFilter(
  value: string,
): value is NotificationUnreadFilter {
  return (NOTIFICATION_UNREAD_FILTER_VALUES as readonly string[]).includes(value);
}

export const NOTIFICATION_UNREAD_FILTER_KEYS: Record<
  NotificationUnreadFilter,
  string
> = {
  all: "directory.unread.all",
  unread: "directory.unread.unread",
  read: "directory.unread.read",
};

export const NOTIFICATION_SORT_BY_VALUES = [
  "createdAt",
  "readAt",
  "type",
] as const satisfies readonly NonNullable<NotificationListQuery["sortBy"]>[];

export type NotificationSortBy = (typeof NOTIFICATION_SORT_BY_VALUES)[number];

export function isNotificationSortBy(value: string): value is NotificationSortBy {
  return (NOTIFICATION_SORT_BY_VALUES as readonly string[]).includes(value);
}

export const NOTIFICATION_SORT_KEYS: Record<NotificationSortBy, string> = {
  createdAt: "directory.sort.createdAt",
  readAt: "directory.sort.readAt",
  type: "directory.sort.type",
};

export const NOTIFICATION_SORT_ORDER_VALUES = [
  "asc",
  "desc",
] as const satisfies readonly SortOrder[];

export const NOTIFICATION_SORT_ORDER_KEYS: Record<SortOrder, string> = {
  asc: "directory.order.ascending",
  desc: "directory.order.descending",
};

export function isNotificationSortOrder(value: string): value is SortOrder {
  return value === "asc" || value === "desc";
}
