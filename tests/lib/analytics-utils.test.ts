import { describe, expect, it } from "vitest";
import {
  ANALYTICS_PRESET_KEYS,
  DEFAULT_ANALYTICS_PRESET,
  defaultAnalyticsRange,
  resolveAnalyticsPreset,
} from "@/features/analytics/analytics-config";
import {
  buildAttendanceHeatmap,
  sumNumbers,
} from "@/features/analytics/analytics-utils";
import { validateAdvancedRange } from "@/features/dashboard/dashboard-utils";
import type { AttendanceDayPoint } from "@/types/api";

function makeDay(
  date: string,
  records: number,
  attendanceRate: number,
): AttendanceDayPoint {
  return {
    date,
    records,
    present: records,
    absent: 0,
    late: 0,
    halfDay: 0,
    onLeave: 0,
    holiday: 0,
    workedMinutes: records * 480,
    lateMinutes: 0,
    scheduledRecords: records,
    attendanceRate,
    absenceRate: 0,
    punctualityRate: 100,
  };
}

describe("analytics config", () => {
  it("resolves every preset into a valid inclusive range", () => {
    const now = new Date(2026, 11, 20);
    for (const preset of ANALYTICS_PRESET_KEYS) {
      const range = resolveAnalyticsPreset(preset, now);
      expect(validateAdvancedRange(range.from, range.to)).toBeNull();
      expect(range.to).toBe("2026-12-20");
    }
  });

  it("builds expected preset boundaries", () => {
    const now = new Date(2026, 11, 20);
    expect(resolveAnalyticsPreset("last30", now)).toEqual({
      from: "2026-11-21",
      to: "2026-12-20",
    });
    expect(resolveAnalyticsPreset("last90", now)).toEqual({
      from: "2026-09-22",
      to: "2026-12-20",
    });
    expect(resolveAnalyticsPreset("last6m", now)).toEqual({
      from: "2026-07-01",
      to: "2026-12-20",
    });
    expect(resolveAnalyticsPreset("last12m", now)).toEqual({
      from: "2026-01-01",
      to: "2026-12-20",
    });
    expect(resolveAnalyticsPreset("ytd", now)).toEqual({
      from: "2026-01-01",
      to: "2026-12-20",
    });
    expect(defaultAnalyticsRange(now)).toEqual(
      resolveAnalyticsPreset(DEFAULT_ANALYTICS_PRESET, now),
    );
  });

  it("keeps last 12 months valid on leap-year boundaries", () => {
    const now = new Date(2024, 1, 29);
    const range = resolveAnalyticsPreset("last12m", now);
    expect(validateAdvancedRange(range.from, range.to)).toBeNull();
  });
});

describe("analytics utils", () => {
  it("builds a month-by-day heatmap dataset from daily attendance", () => {
    const heatmap = buildAttendanceHeatmap(
      [
        makeDay("2026-01-02", 4, 92.5),
        makeDay("2026-01-01", 3, 100),
        makeDay("2025-12-31", 2, 80),
        makeDay("not-a-date", 1, 50),
      ],
      "en",
    );

    expect(heatmap.rows.map((row) => row.key)).toEqual([
      "2025-12",
      "2026-01",
    ]);
    expect(heatmap.rows[0]?.label).toContain("2025");
    expect(heatmap.columns).toHaveLength(31);
    expect(heatmap.columns[0]).toEqual({ key: "1", label: "1" });
    expect(heatmap.cells).toHaveLength(3);
    expect(heatmap.cells).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          row: "2025-12",
          column: "31",
          value: 80,
        }),
      ]),
    );
    expect(heatmap.tableRows).toHaveLength(3);
    expect(heatmap.tableRows[0]?.[1]).toBe("92.5%");
  });

  it("returns empty heatmap rows when no valid days exist", () => {
    const heatmap = buildAttendanceHeatmap([], "en");
    expect(heatmap.rows).toEqual([]);
    expect(heatmap.cells).toEqual([]);
    expect(heatmap.columns).toHaveLength(31);
  });

  it("sums numeric values", () => {
    expect(sumNumbers([1, 2.5, 3])).toBe(6.5);
    expect(sumNumbers([])).toBe(0);
  });
});
