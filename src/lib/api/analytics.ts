import type {
  AttendanceAnalytics,
  DashboardMetrics,
  EmploymentStatus,
  HeadcountGrowthAnalytics,
  HeadcountReport,
  LeaveAnalytics,
  PayrollAnalytics,
  PerformanceAnalytics,
  RecruitmentAnalytics,
} from "@/types/api";
import { apiGet } from "./client";

export interface AdvancedRangeQuery {
  from?: string;
  to?: string;
}

export function getDashboardMetrics(): Promise<DashboardMetrics> {
  return apiGet<DashboardMetrics>("/analytics/dashboard");
}

export function getHeadcountGrowthAnalytics(
  query?: AdvancedRangeQuery,
): Promise<HeadcountGrowthAnalytics> {
  return apiGet<HeadcountGrowthAnalytics>(
    "/analytics/advanced/headcount-growth",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getAdvancedLeaveAnalytics(
  query?: AdvancedRangeQuery & { year?: number },
): Promise<LeaveAnalytics> {
  return apiGet<LeaveAnalytics>(
    "/analytics/advanced/leave",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getPayrollAnalytics(query?: AdvancedRangeQuery): Promise<PayrollAnalytics> {
  return apiGet<PayrollAnalytics>(
    "/analytics/advanced/payroll",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getRecruitmentAnalytics(
  query?: AdvancedRangeQuery,
): Promise<RecruitmentAnalytics> {
  return apiGet<RecruitmentAnalytics>(
    "/analytics/advanced/recruitment",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getPerformanceAnalytics(
  query?: AdvancedRangeQuery,
): Promise<PerformanceAnalytics> {
  return apiGet<PerformanceAnalytics>(
    "/analytics/advanced/performance",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export interface HeadcountReportQuery {
  asOf?: string;
  departmentId?: string;
  designationId?: string;
  employmentStatus?: EmploymentStatus;
}

export function getHeadcountReport(query?: HeadcountReportQuery): Promise<HeadcountReport> {
  return apiGet<HeadcountReport>(
    "/reports/headcount",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getAttendanceReport(query: {
  from: string;
  to: string;
  departmentId?: string;
}): Promise<AttendanceAnalytics> {
  return apiGet<AttendanceAnalytics>("/reports/attendance", {
    from: query.from,
    to: query.to,
    departmentId: query.departmentId,
  });
}

export function getLeaveReport(query: {
  from: string;
  to: string;
  departmentId?: string;
  year?: number;
}): Promise<LeaveAnalytics> {
  return apiGet<LeaveAnalytics>("/reports/leave", {
    from: query.from,
    to: query.to,
    departmentId: query.departmentId,
    year: query.year,
  });
}
