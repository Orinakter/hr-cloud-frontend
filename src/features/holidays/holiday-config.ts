export const HOLIDAY_PAGE_SIZE = 10;
export const HOLIDAY_YEAR_MIN = 2000;
export const HOLIDAY_YEAR_MAX = 2100;
export const HOLIDAY_DESCRIPTION_MAX_LENGTH = 500;
export const HOLIDAY_NAME_MAX_LENGTH = 100;

export const HOLIDAY_SORT_ORDER_VALUES = ["asc", "desc"] as const;

export const HOLIDAY_SORT_ORDER_KEYS = {
  asc: "directory.order.ascending",
  desc: "directory.order.descending",
} as const;
