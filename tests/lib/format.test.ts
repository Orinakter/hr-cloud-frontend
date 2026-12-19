import { describe, expect, it } from "vitest";
import {
  addDaysInputValue,
  centsToAmountInput,
  diffInDays,
  formatBytes,
  formatCents,
  formatDateOnly,
  formatMinutes,
  formatNumber,
  formatRate,
  formatRelativeTime,
  formatTime,
  parseAmountToCents,
  parseDateValue,
  startOfMonthInputValue,
  toDateInputValue,
} from "@/lib/utils/format";

describe("format helpers", () => {
  it("formats numbers per locale", () => {
    expect(formatNumber(1234567.89, "en", { maximumFractionDigits: 1 })).toBe("1,234,567.9");
    expect(formatNumber(1234, "bn")).toContain("১");
    expect(formatNumber(null, "en")).toBe("—");
  });

  it("formats currency from cents", () => {
    expect(formatCents(125050, "USD", "en")).toBe("$1,250.50");
    expect(formatCents(0, "BDT", "bn")).toContain("৳");
    expect(formatCents(undefined, "USD", "en")).toBe("—");
  });

  it("formats rates and percentages", () => {
    expect(formatRate(93.45, "en")).toBe("93.5%");
    expect(formatRate(null, "en")).toBe("—");
  });

  it("parses date-only values without timezone drift", () => {
    const date = parseDateValue("2026-01-15");
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(0);
    expect(date.getDate()).toBe(15);
  });

  it("formats dates and times", () => {
    expect(formatDateOnly("2026-01-15", "en")).toContain("2026");
    expect(formatDateOnly("2026-01-15", "en")).toContain("Jan");
    expect(formatTime("09:30", "en")).toMatch(/9:30/);
    expect(formatDateOnly("", "en")).toBe("—");
  });

  it("formats bytes, minutes and relative time", () => {
    expect(formatBytes(1024, "en")).toBe("1 KB");
    expect(formatBytes(1048576, "en")).toBe("1 MB");
    expect(formatMinutes(510)).toBe("8h 30m");
    expect(formatMinutes(45)).toBe("45m");
    expect(formatMinutes(120)).toBe("2h");
    const now = new Date("2026-03-10T12:00:00Z");
    expect(formatRelativeTime("2026-03-10T11:55:00Z", "en", now)).toBe("5 minutes ago");
    expect(formatRelativeTime("2026-03-12T12:00:00Z", "en", now)).toBe("in 2 days");
  });

  it("handles date input arithmetic", () => {
    expect(toDateInputValue(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(startOfMonthInputValue(new Date(2026, 4, 22))).toBe("2026-05-01");
    expect(addDaysInputValue("2026-01-30", 3)).toBe("2026-02-02");
    expect(diffInDays("2026-01-01", "2026-01-11")).toBe(10);
  });

  it("converts between major units and integer cents", () => {
    expect(parseAmountToCents("1250.50")).toBe(125050);
    expect(parseAmountToCents("1,000")).toBe(100000);
    expect(parseAmountToCents("12.345")).toBeNull();
    expect(parseAmountToCents("abc")).toBeNull();
    expect(centsToAmountInput(125050)).toBe("1250.50");
    expect(centsToAmountInput(5)).toBe("0.05");
    expect(centsToAmountInput(null)).toBe("");
  });
});
