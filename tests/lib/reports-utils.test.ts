import { describe, expect, it, vi } from "vitest";
import {
  buildAttendanceReportQuery,
  buildHeadcountReportQuery,
  buildLeaveReportQuery,
  buildReportYearOptions,
  calculateShare,
  defaultAsOfDate,
  defaultReportsRange,
  getLeaveStatusCount,
  isValidReportDate,
  validateReportRange,
} from "@/features/reports/reports-config";
import {
  buildAttendanceCsvRows,
  buildCsv,
  buildHeadcountCsvRows,
  buildLeaveCsvRows,
  downloadCsv,
  escapeCsvCell,
} from "@/features/reports/reports-csv";
import type {
  AttendanceAnalytics,
  AttendanceTotals,
  HeadcountReport,
  LeaveAnalytics,
} from "@/types/api";

function makeAttendanceTotals(
  overrides: Partial<AttendanceTotals> = {},
): AttendanceTotals {
  return {
    records: 20,
    present: 15,
    absent: 1,
    late: 2,
    halfDay: 1,
    onLeave: 1,
    holiday: 0,
    workedMinutes: 9000,
    lateMinutes: 30,
    scheduledRecords: 19,
    attendanceRate: 94.74,
    absenceRate: 5.26,
    punctualityRate: 88.89,
    ...overrides,
  };
}

const headcountFixture: HeadcountReport = {
  asOf: "2026-12-20",
  totalEmployees: 12,
  byStatus: { ACTIVE: 9, INACTIVE: 1, TERMINATED: 1, ON_LEAVE: 1 },
  byEmploymentType: { FULL_TIME: 8, PART_TIME: 1, CONTRACT: 2, INTERN: 1 },
  byDepartment: [
    { departmentId: "dept-1", departmentName: "Engineering", count: 7 },
    { departmentId: null, departmentName: "Unassigned", count: 5 },
  ],
  byDesignation: [
    { designationId: "des-1", designationTitle: "Engineer", count: 6 },
    { designationId: null, designationTitle: "Unassigned", count: 6 },
  ],
};

const attendanceFixture: AttendanceAnalytics = {
  from: "2026-12-01",
  to: "2026-12-02",
  totals: makeAttendanceTotals(),
  byDepartment: [
    {
      departmentId: "dept-1",
      departmentName: "Engineering",
      ...makeAttendanceTotals(),
    },
  ],
  byDay: [
    { date: "2026-12-01", ...makeAttendanceTotals() },
    { date: "2026-12-02", ...makeAttendanceTotals({ records: 10 }) },
  ],
};

const leaveFixture: LeaveAnalytics = {
  from: "2026-12-01",
  to: "2026-12-31",
  year: 2026,
  requests: {
    total: 4,
    pending: 1,
    approved: 2,
    rejected: 1,
    cancelled: 0,
    totalDays: 7,
  },
  utilization: [
    {
      leaveTypeId: "lt-1",
      leaveTypeName: "Annual",
      leaveTypeCode: "ANNUAL",
      allocatedDays: 20,
      usedDays: 5,
      remainingDays: 15,
      utilizationRate: 25,
      approvedDays: 5,
      requests: 2,
    },
  ],
  byDepartment: [
    {
      departmentId: "dept-1",
      departmentName: "Engineering",
      requests: 2,
      approvedDays: 5,
    },
  ],
};

describe("reports config", () => {
  it("builds the default range and validates report dates", () => {
    const now = new Date(2026, 11, 20);
    expect(defaultAsOfDate(now)).toBe("2026-12-20");
    expect(defaultReportsRange(now)).toEqual({
      from: "2026-11-21",
      to: "2026-12-20",
    });
    expect(validateReportRange("2026-12-01", "2026-12-31")).toBeNull();
    expect(validateReportRange("2026-12-31", "2026-12-01")).toBe("order");
    expect(validateReportRange("2026-01-01", "2027-01-02")).toBe("tooLong");
    expect(validateReportRange("", "2026-12-31")).toBe("invalid");
    expect(isValidReportDate("2026-12-20")).toBe(true);
    expect(isValidReportDate("2026-02-30")).toBe(false);
    expect(isValidReportDate("20-12-2026")).toBe(false);
  });

  it("builds recent year options and query objects", () => {
    expect(buildReportYearOptions(new Date(2026, 0, 1))).toEqual([
      2026, 2025, 2024, 2023, 2022,
    ]);
    expect(
      buildHeadcountReportQuery({
        asOf: "2026-12-20",
        departmentId: "dept-1",
        designationId: "",
        employmentStatus: "ACTIVE",
      }),
    ).toEqual({
      asOf: "2026-12-20",
      departmentId: "dept-1",
      employmentStatus: "ACTIVE",
    });
    expect(
      buildAttendanceReportQuery({
        from: "2026-12-01",
        to: "2026-12-31",
        departmentId: "",
      }),
    ).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(
      buildLeaveReportQuery({
        from: "2026-12-01",
        to: "2026-12-31",
        year: 2026,
        departmentId: "dept-1",
      }),
    ).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
      year: 2026,
      departmentId: "dept-1",
    });
  });

  it("maps leave status counts and calculates shares", () => {
    expect(getLeaveStatusCount(leaveFixture.requests, "PENDING")).toBe(1);
    expect(getLeaveStatusCount(leaveFixture.requests, "APPROVED")).toBe(2);
    expect(getLeaveStatusCount(leaveFixture.requests, "REJECTED")).toBe(1);
    expect(getLeaveStatusCount(leaveFixture.requests, "CANCELLED")).toBe(0);
    expect(calculateShare(7, 12)).toBe(58.33);
    expect(calculateShare(1, 0)).toBe(0);
  });
});

describe("reports CSV", () => {
  it("escapes CSV cells and serializes rows", () => {
    expect(escapeCsvCell("Engineering")).toBe("Engineering");
    expect(escapeCsvCell('Say "hi", team')).toBe('"Say ""hi"", team"');
    expect(escapeCsvCell("line\nbreak")).toBe('"line\nbreak"');
    expect(escapeCsvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(escapeCsvCell(null)).toBe("");
    expect(
      buildCsv([
        ["Name", "Count"],
        ["Engineering", 3],
      ]),
    ).toBe("Name,Count\r\nEngineering,3");
  });

  it("builds headcount CSV rows from loaded report data", () => {
    const rows = buildHeadcountCsvRows(
      headcountFixture,
      {
        section: "Section",
        label: "Label",
        value: "Value",
        summary: "Summary",
        asOf: "As of date",
        totalEmployees: "Total employees",
        byStatus: "By status",
        byEmploymentType: "By employment type",
        byDepartment: "By department",
        byDesignation: "By designation",
      },
      {
        formatDate: () => "Dec 20, 2026",
        statusLabel: (status) => status,
        typeLabel: (type) => type,
      },
    );

    expect(rows[0]).toEqual(["Section", "Label", "Value"]);
    expect(rows).toContainEqual(["Summary", "As of date", "Dec 20, 2026"]);
    expect(rows).toContainEqual(["Summary", "Total employees", 12]);
    expect(rows).toContainEqual(["By status", "ACTIVE", 9]);
    expect(rows).toContainEqual(["By employment type", "FULL_TIME", 8]);
    expect(rows).toContainEqual(["By department", "Engineering", 7]);
    expect(rows).toContainEqual(["By designation", "Engineer", 6]);
  });

  it("builds attendance CSV rows with summary, daily and department scopes", () => {
    const rows = buildAttendanceCsvRows(
      attendanceFixture,
      {
        scope: "Scope",
        name: "Name",
        summary: "Summary",
        total: "Total",
        daily: "Daily",
        department: "Department",
        attendanceRate: "Attendance rate",
        punctualityRate: "Punctuality rate",
        present: "Present",
        late: "Late",
        absent: "Absent",
        halfDay: "Half day",
        onLeave: "On leave",
        holiday: "Holiday",
        records: "Records",
      },
      { locale: "en", formatDate: (value) => `date:${value}` },
    );

    expect(rows[0]).toHaveLength(11);
    expect(rows[1]).toEqual([
      "Summary",
      "Total",
      "94.7%",
      "88.9%",
      15,
      2,
      1,
      1,
      1,
      0,
      20,
    ]);
    expect(rows).toContainEqual([
      "Daily",
      "date:2026-12-01",
      "94.7%",
      "88.9%",
      15,
      2,
      1,
      1,
      1,
      0,
      20,
    ]);
    expect(rows).toContainEqual([
      "Department",
      "Engineering",
      "94.7%",
      "88.9%",
      15,
      2,
      1,
      1,
      1,
      0,
      20,
    ]);
  });

  it("builds leave CSV rows with summary, status, utilization and department scopes", () => {
    const rows = buildLeaveCsvRows(
      leaveFixture,
      {
        scope: "Scope",
        name: "Name",
        requests: "Requests",
        days: "Days",
        allocatedDays: "Allocated days",
        usedDays: "Used days",
        remainingDays: "Remaining days",
        utilizationRate: "Utilization rate",
        summary: "Summary",
        totalRequests: "Total requests",
        totalDays: "Total days",
        status: "Status",
        utilization: "Utilization",
        department: "Department",
      },
      { locale: "en", statusLabel: (status) => status },
    );

    expect(rows[0]).toHaveLength(8);
    expect(rows).toContainEqual([
      "Summary",
      "Total requests",
      4,
      7,
      "",
      "",
      "",
      "",
    ]);
    expect(rows).toContainEqual([
      "Status",
      "APPROVED",
      2,
      "",
      "",
      "",
      "",
      "",
    ]);
    expect(rows).toContainEqual([
      "Utilization",
      "Annual",
      2,
      5,
      20,
      5,
      15,
      "25%",
    ]);
    expect(rows).toContainEqual([
      "Department",
      "Engineering",
      2,
      5,
      "",
      "",
      "",
      "",
    ]);
  });

  it("downloads CSV rows with a UTF-8 BOM and revokes the object URL", async () => {
    const createObjectURL = vi.fn((_blob: Blob) => "blob:report");
    const revokeObjectURL = vi.fn();
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    Object.defineProperty(URL, "createObjectURL", {
      value: createObjectURL,
      configurable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      value: revokeObjectURL,
      configurable: true,
    });
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    try {
      downloadCsv("report.csv", [
        ["Name", "Count"],
        ["Engineering", 3],
      ]);

      expect(createObjectURL).toHaveBeenCalledTimes(1);
      const blob = createObjectURL.mock.calls[0]?.[0];
      expect(blob?.type).toContain("text/csv");
      if (!blob) {
        throw new Error("Expected a CSV blob");
      }
      const bytes = await new Promise<Uint8Array>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve(new Uint8Array(reader.result as ArrayBuffer));
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(blob);
      });
      expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
      expect(new TextDecoder().decode(bytes.slice(3))).toBe(
        "Name,Count\r\nEngineering,3",
      );
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:report");
    } finally {
      clickSpy.mockRestore();
      Object.defineProperty(URL, "createObjectURL", {
        value: originalCreate,
        configurable: true,
      });
      Object.defineProperty(URL, "revokeObjectURL", {
        value: originalRevoke,
        configurable: true,
      });
    }
  });
});
