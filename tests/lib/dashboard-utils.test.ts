import { describe, expect, it } from "vitest";
import {
  defaultAdvancedRange,
  formatReportingPeriod,
  validateAdvancedRange,
} from "@/features/dashboard/dashboard-utils";

describe("dashboard utils", () => {
  it("builds the default advanced range over the last six months", () => {
    const range = defaultAdvancedRange(new Date(2026, 11, 20));
    expect(range).toEqual({ from: "2026-07-01", to: "2026-12-20" });
  });

  it("validates date ranges against backend constraints", () => {
    expect(validateAdvancedRange("2026-13-01", "2026-12-31")).toBe("invalid");
    expect(validateAdvancedRange("2026-02-30", "2026-03-01")).toBe("invalid");
    expect(validateAdvancedRange("2026-05-02", "2026-05-01")).toBe("order");
    expect(validateAdvancedRange("2025-01-01", "2026-01-02")).toBe("tooLong");
    expect(validateAdvancedRange("2025-01-01", "2026-01-01")).toBeNull();
    expect(validateAdvancedRange("2026-12-20", "2026-12-20")).toBeNull();
  });

  it("formats reporting periods and preserves malformed values", () => {
    expect(formatReportingPeriod("2026-03", "en")).toContain("2026");
    expect(formatReportingPeriod("2026-03", "en")).toMatch(/Mar/);
    expect(formatReportingPeriod("invalid", "en")).toBe("invalid");
    expect(formatReportingPeriod("2026-00", "en")).toBe("2026-00");
  });
});
