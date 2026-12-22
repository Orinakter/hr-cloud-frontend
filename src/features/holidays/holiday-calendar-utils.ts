import { toDateInputValue } from "@/lib/utils/format";
import type { Holiday } from "@/types/api";

export interface HolidayCalendarMonth {
  year: number;
  month: number;
}

export interface HolidayCalendarCell {
  /** Date key formatted as `YYYY-MM-DD`. */
  date: string;
  day: number;
  isCurrentMonth: boolean;
  isToday: boolean;
}

export interface HolidayMonthRange {
  from: string;
  to: string;
}

/** Calendar weeks start on Sunday, matching weekday indexes 0–6. */
export const HOLIDAY_CALENDAR_WEEK_START = 0;
const CALENDAR_CELL_COUNT = 42;

export function currentHolidayCalendarMonth(now: Date = new Date()): HolidayCalendarMonth {
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

export function getHolidayMonthRange(year: number, month: number): HolidayMonthRange {
  const paddedMonth = `${month}`.padStart(2, "0");
  const lastDay = new Date(year, month, 0).getDate();
  return {
    from: `${year}-${paddedMonth}-01`,
    to: `${year}-${paddedMonth}-${`${lastDay}`.padStart(2, "0")}`,
  };
}

export function shiftHolidayCalendarMonth(
  month: HolidayCalendarMonth,
  delta: number,
): HolidayCalendarMonth {
  const date = new Date(month.year, month.month - 1 + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

export function buildHolidayCalendarCells(
  year: number,
  month: number,
  today: string = toDateInputValue(),
): HolidayCalendarCell[] {
  const firstOfMonth = new Date(year, month - 1, 1);
  const leadingOffset =
    (firstOfMonth.getDay() - HOLIDAY_CALENDAR_WEEK_START + 7) % 7;
  const gridStart = new Date(
    firstOfMonth.getFullYear(),
    firstOfMonth.getMonth(),
    1 - leadingOffset,
  );

  return Array.from({ length: CALENDAR_CELL_COUNT }, (_, index) => {
    const date = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + index,
    );
    const dateKey = toDateInputValue(date);
    return {
      date: dateKey,
      day: date.getDate(),
      isCurrentMonth:
        date.getFullYear() === year && date.getMonth() === month - 1,
      isToday: dateKey === today,
    };
  });
}

export function groupHolidaysByDate(
  holidays: readonly Holiday[],
): Map<string, Holiday[]> {
  const grouped = new Map<string, Holiday[]>();
  for (const holiday of holidays) {
    const existing = grouped.get(holiday.date);
    if (existing) {
      existing.push(holiday);
    } else {
      grouped.set(holiday.date, [holiday]);
    }
  }
  return grouped;
}
