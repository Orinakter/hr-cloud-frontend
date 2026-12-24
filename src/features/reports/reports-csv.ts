import { formatRate } from "@/lib/utils/format";
import type {
  AttendanceAnalytics,
  HeadcountReport,
  LeaveAnalytics,
  LeaveRequestStatus,
} from "@/types/api";
import {
  REPORT_EMPLOYMENT_STATUS_ORDER,
  REPORT_EMPLOYMENT_TYPE_ORDER,
  REPORT_LEAVE_STATUS_ORDER,
  getLeaveStatusCount,
} from "./reports-config";

export type CsvCell = string | number | null | undefined;
export type CsvRow = ReadonlyArray<CsvCell>;

/** Escapes a single CSV cell, quoting delimiters and neutralizing formula prefixes. */
export function escapeCsvCell(value: CsvCell): string {
  if (value === null || value === undefined) {
    return "";
  }
  const raw = typeof value === "number" ? String(value) : value;
  const safe =
    typeof value === "string" && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/** Serializes rows into RFC 4180-style CSV with CRLF line endings. */
export function buildCsv(rows: readonly CsvRow[]): string {
  return rows.map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
}

/** Triggers a browser download for the given CSV rows. No-op outside the browser. */
export function downloadCsv(filename: string, rows: readonly CsvRow[]): void {
  if (
    typeof document === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return;
  }
  const blob = new Blob([`\uFEFF${buildCsv(rows)}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export interface HeadcountCsvLabels {
  section: string;
  label: string;
  value: string;
  summary: string;
  asOf: string;
  totalEmployees: string;
  byStatus: string;
  byEmploymentType: string;
  byDepartment: string;
  byDesignation: string;
}

export interface HeadcountCsvOptions {
  formatDate: (value: string) => string;
  statusLabel: (status: (typeof REPORT_EMPLOYMENT_STATUS_ORDER)[number]) => string;
  typeLabel: (type: (typeof REPORT_EMPLOYMENT_TYPE_ORDER)[number]) => string;
}

export function buildHeadcountCsvRows(
  data: HeadcountReport,
  labels: HeadcountCsvLabels,
  options: HeadcountCsvOptions,
): CsvRow[] {
  const rows: CsvRow[] = [
    [labels.section, labels.label, labels.value],
    [labels.summary, labels.asOf, options.formatDate(data.asOf)],
    [labels.summary, labels.totalEmployees, data.totalEmployees],
  ];
  for (const status of REPORT_EMPLOYMENT_STATUS_ORDER) {
    rows.push([labels.byStatus, options.statusLabel(status), data.byStatus[status] ?? 0]);
  }
  for (const type of REPORT_EMPLOYMENT_TYPE_ORDER) {
    rows.push([
      labels.byEmploymentType,
      options.typeLabel(type),
      data.byEmploymentType[type] ?? 0,
    ]);
  }
  for (const department of data.byDepartment) {
    rows.push([labels.byDepartment, department.departmentName, department.count]);
  }
  for (const designation of data.byDesignation) {
    rows.push([
      labels.byDesignation,
      designation.designationTitle,
      designation.count,
    ]);
  }
  return rows;
}

export interface AttendanceCsvLabels {
  scope: string;
  name: string;
  summary: string;
  total: string;
  daily: string;
  department: string;
  attendanceRate: string;
  punctualityRate: string;
  present: string;
  late: string;
  absent: string;
  halfDay: string;
  onLeave: string;
  holiday: string;
  records: string;
}

export interface AttendanceCsvOptions {
  locale: string;
  formatDate: (value: string) => string;
}

export function buildAttendanceCsvRows(
  data: AttendanceAnalytics,
  labels: AttendanceCsvLabels,
  options: AttendanceCsvOptions,
): CsvRow[] {
  const header: CsvRow = [
    labels.scope,
    labels.name,
    labels.attendanceRate,
    labels.punctualityRate,
    labels.present,
    labels.late,
    labels.absent,
    labels.halfDay,
    labels.onLeave,
    labels.holiday,
    labels.records,
  ];
  const metricRow = (
    scope: string,
    name: string,
    bucket: AttendanceAnalytics["totals"],
  ): CsvRow => [
    scope,
    name,
    formatRate(bucket.attendanceRate, options.locale),
    formatRate(bucket.punctualityRate, options.locale),
    bucket.present,
    bucket.late,
    bucket.absent,
    bucket.halfDay,
    bucket.onLeave,
    bucket.holiday,
    bucket.records,
  ];
  return [
    header,
    metricRow(labels.summary, labels.total, data.totals),
    ...data.byDay.map((day) =>
      metricRow(labels.daily, options.formatDate(day.date), day),
    ),
    ...data.byDepartment.map((department) =>
      metricRow(labels.department, department.departmentName, department),
    ),
  ];
}

export interface LeaveCsvLabels {
  scope: string;
  name: string;
  requests: string;
  days: string;
  allocatedDays: string;
  usedDays: string;
  remainingDays: string;
  utilizationRate: string;
  summary: string;
  totalRequests: string;
  totalDays: string;
  status: string;
  utilization: string;
  department: string;
}

export interface LeaveCsvOptions {
  locale: string;
  statusLabel: (status: LeaveRequestStatus) => string;
}

export function buildLeaveCsvRows(
  data: LeaveAnalytics,
  labels: LeaveCsvLabels,
  options: LeaveCsvOptions,
): CsvRow[] {
  const rows: CsvRow[] = [
    [
      labels.scope,
      labels.name,
      labels.requests,
      labels.days,
      labels.allocatedDays,
      labels.usedDays,
      labels.remainingDays,
      labels.utilizationRate,
    ],
    [
      labels.summary,
      labels.totalRequests,
      data.requests.total,
      data.requests.totalDays,
      "",
      "",
      "",
      "",
    ],
  ];
  for (const status of REPORT_LEAVE_STATUS_ORDER) {
    rows.push([
      labels.status,
      options.statusLabel(status),
      getLeaveStatusCount(data.requests, status),
      "",
      "",
      "",
      "",
      "",
    ]);
  }
  for (const entry of data.utilization) {
    rows.push([
      labels.utilization,
      entry.leaveTypeName,
      entry.requests,
      entry.approvedDays,
      entry.allocatedDays,
      entry.usedDays,
      entry.remainingDays,
      formatRate(entry.utilizationRate, options.locale),
    ]);
  }
  for (const entry of data.byDepartment) {
    rows.push([
      labels.department,
      entry.departmentName,
      entry.requests,
      entry.approvedDays,
      "",
      "",
      "",
      "",
    ]);
  }
  return rows;
}
