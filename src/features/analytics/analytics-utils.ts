import type { AttendanceDayPoint } from "@/types/api";
import {
  formatDateOnly,
  formatMonthYear,
  formatNumber,
  formatRate,
} from "@/lib/utils/format";

export interface AttendanceHeatmapCell {
  row: string;
  column: string;
  value: number;
  label: string;
}

export interface AttendanceHeatmapData {
  rows: Array<{ key: string; label: string }>;
  columns: Array<{ key: string; label: string }>;
  cells: AttendanceHeatmapCell[];
  tableRows: Array<[string, string]>;
}

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Builds a month-by-day calendar heatmap dataset from daily attendance analytics.
 * Months are rows and days of the month are columns; missing days stay blank.
 */
export function buildAttendanceHeatmap(
  byDay: readonly AttendanceDayPoint[],
  locale: string,
): AttendanceHeatmapData {
  const columns = Array.from({ length: 31 }, (_, index) => {
    const day = index + 1;
    return {
      key: String(day),
      label: formatNumber(day, locale, { useGrouping: false }),
    };
  });
  const rowMap = new Map<
    string,
    { key: string; label: string; year: number; month: number }
  >();
  const cells: AttendanceHeatmapCell[] = [];
  const tableRows: Array<[string, string]> = [];

  for (const point of byDay) {
    const match = DATE_ONLY_PATTERN.exec(point.date);
    if (!match) {
      continue;
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) {
      continue;
    }
    const rowKey = `${year}-${String(month).padStart(2, "0")}`;
    if (!rowMap.has(rowKey)) {
      rowMap.set(rowKey, {
        key: rowKey,
        label: formatMonthYear(year, month, locale),
        year,
        month,
      });
    }
    cells.push({
      row: rowKey,
      column: String(day),
      value: point.attendanceRate,
      label: `${formatDateOnly(point.date, locale)}: ${formatRate(point.attendanceRate, locale)}`,
    });
    tableRows.push([
      formatDateOnly(point.date, locale),
      formatRate(point.attendanceRate, locale),
    ]);
  }

  const rows = [...rowMap.values()]
    .sort((left, right) => left.year - right.year || left.month - right.month)
    .map(({ key, label }) => ({ key, label }));

  return { rows, columns, cells, tableRows };
}

/** Sums a numeric list; returns 0 for empty lists. */
export function sumNumbers(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
