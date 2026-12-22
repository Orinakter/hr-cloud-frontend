import type {
  AttendanceAnalytics,
  AttendanceRecord,
  AttendanceStatus,
  AttendanceSummary,
  DeletedFlag,
  ManualMarkAttendanceInput,
  PaginationMeta,
  SortOrder,
  UpdateAttendanceFormInput,
} from "@/types/api";
import { apiDelete, apiGet, apiGetWithMeta, apiPatch, apiPost } from "./client";

export interface AttendanceListQuery {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  date?: string;
  employeeId?: string;
  departmentId?: string;
  status?: AttendanceStatus;
  sortOrder?: SortOrder;
}

export interface MyAttendanceQuery {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  sortOrder?: SortOrder;
}

export interface AttendanceSummaryQuery {
  from?: string;
  to?: string;
  employeeId?: string;
  departmentId?: string;
}

export function checkIn(): Promise<AttendanceRecord> {
  return apiPost<AttendanceRecord>("/attendance/check-in");
}

export function checkOut(): Promise<AttendanceRecord> {
  return apiPost<AttendanceRecord>("/attendance/check-out");
}

export function getMyAttendance(
  query?: MyAttendanceQuery,
): Promise<{ data: AttendanceRecord[]; meta: PaginationMeta }> {
  return apiGetWithMeta<AttendanceRecord[]>(
    "/attendance/me",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getAttendanceSummary(
  query?: AttendanceSummaryQuery,
): Promise<AttendanceSummary> {
  return apiGet<AttendanceSummary>(
    "/attendance/summary",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function markAttendance(input: ManualMarkAttendanceInput): Promise<AttendanceRecord> {
  return apiPost<AttendanceRecord>("/attendance/mark", input);
}

export function getAttendance(
  query?: AttendanceListQuery,
): Promise<{ data: AttendanceRecord[]; meta: PaginationMeta }> {
  return apiGetWithMeta<AttendanceRecord[]>(
    "/attendance",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getAttendanceRecord(id: string): Promise<AttendanceRecord> {
  return apiGet<AttendanceRecord>(`/attendance/${encodeURIComponent(id)}`);
}

export function updateAttendanceRecord(
  id: string,
  input: UpdateAttendanceFormInput,
): Promise<AttendanceRecord> {
  return apiPatch<AttendanceRecord>(`/attendance/${encodeURIComponent(id)}`, input);
}

export function deleteAttendanceRecord(id: string): Promise<DeletedFlag> {
  return apiDelete<DeletedFlag>(`/attendance/${encodeURIComponent(id)}`);
}

export interface AdvancedAnalyticsRange {
  from?: string;
  to?: string;
  year?: number;
  departmentId?: string;
}

export function getAttendanceAnalytics(
  query?: AdvancedAnalyticsRange,
): Promise<AttendanceAnalytics> {
  return apiGet<AttendanceAnalytics>(
    "/analytics/advanced/attendance",
    query as Record<string, string | number | boolean | undefined>,
  );
}
