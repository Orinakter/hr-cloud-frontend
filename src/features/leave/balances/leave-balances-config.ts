export const LEAVE_BALANCE_PAGE_SIZE = 10;
export const LEAVE_BALANCE_YEAR_MIN = 2000;
export const LEAVE_BALANCE_YEAR_MAX = 2100;
export const LEAVE_BALANCE_ALLOCATED_DAYS_MIN = 0;
export const LEAVE_BALANCE_ALLOCATED_DAYS_MAX = 365;
export const LEAVE_BALANCE_ALLOCATED_DAYS_PATTERN = /^\d+(\.\d{1,2})?$/;
export const LEAVE_BALANCE_ALL_YEARS = "all";
export const LEAVE_BALANCE_YEAR_PATTERN = /^\d{4}$/;

export function isLeaveBalanceYearFilter(value: string): boolean {
  return value === LEAVE_BALANCE_ALL_YEARS || LEAVE_BALANCE_YEAR_PATTERN.test(value);
}

export function isValidLeaveBalanceYear(value: string): boolean {
  const trimmed = value.trim();
  if (!LEAVE_BALANCE_YEAR_PATTERN.test(trimmed)) {
    return false;
  }
  const year = Number(trimmed);
  return (
    Number.isInteger(year) &&
    year >= LEAVE_BALANCE_YEAR_MIN &&
    year <= LEAVE_BALANCE_YEAR_MAX
  );
}
