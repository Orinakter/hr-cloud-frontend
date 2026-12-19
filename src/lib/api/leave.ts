import type {
  ApplyLeaveInput,
  CreateLeaveTypeInput,
  DeletedFlag,
  InitializeBalancesInput,
  InitializeBalancesResult,
  LeaveBalance,
  LeaveBalancesMeResult,
  LeaveRequest,
  LeaveRequestStatus,
  LeaveType,
  PaginationMeta,
  ReviewLeaveInput,
  SortOrder,
  UpsertLeaveBalanceInput,
} from "@/types/api";
import { apiDelete, apiGet, apiGetWithMeta, apiPatch, apiPost, apiRequest } from "./client";

export interface LeaveTypeListQuery {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  sortBy?: "name" | "code" | "createdAt" | "updatedAt";
  sortOrder?: SortOrder;
}

export function getLeaveTypes(
  query?: LeaveTypeListQuery,
): Promise<{ data: LeaveType[]; meta: PaginationMeta }> {
  return apiGetWithMeta<LeaveType[]>(
    "/leave/types",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getLeaveType(id: string): Promise<LeaveType> {
  return apiGet<LeaveType>(`/leave/types/${encodeURIComponent(id)}`);
}

export function createLeaveType(input: CreateLeaveTypeInput): Promise<LeaveType> {
  return apiPost<LeaveType>("/leave/types", input);
}

export function updateLeaveType(id: string, input: Partial<CreateLeaveTypeInput>): Promise<LeaveType> {
  return apiPatch<LeaveType>(`/leave/types/${encodeURIComponent(id)}`, input);
}

export function deleteLeaveType(id: string): Promise<DeletedFlag> {
  return apiDelete<DeletedFlag>(`/leave/types/${encodeURIComponent(id)}`);
}

export function getMyLeaveBalances(year?: number): Promise<LeaveBalancesMeResult> {
  return apiRequest<LeaveBalance[], { total: number; count: number }>("/leave/balances/me", {
    method: "GET",
    query: { year },
  }).then((result) => ({
    data: result.data,
    meta: result.meta ?? { total: result.data.length, count: result.data.length },
  }));
}

export function initializeLeaveBalances(
  input: InitializeBalancesInput,
): Promise<InitializeBalancesResult> {
  return apiPost<InitializeBalancesResult>("/leave/balances/initialize", input);
}

export interface LeaveBalanceListQuery {
  page?: number;
  limit?: number;
  year?: number;
  employeeId?: string;
  leaveTypeId?: string;
}

export function getLeaveBalances(
  query?: LeaveBalanceListQuery,
): Promise<{ data: LeaveBalance[]; meta: PaginationMeta }> {
  return apiGetWithMeta<LeaveBalance[]>(
    "/leave/balances",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function upsertLeaveBalance(input: UpsertLeaveBalanceInput): Promise<LeaveBalance> {
  return apiPost<LeaveBalance>("/leave/balances", input);
}

export interface MyLeaveRequestsQuery {
  page?: number;
  limit?: number;
  status?: LeaveRequestStatus;
  leaveTypeId?: string;
  sortBy?: "createdAt" | "startDate" | "endDate" | "status";
  sortOrder?: SortOrder;
}

export interface LeaveRequestListQuery extends MyLeaveRequestsQuery {
  employeeId?: string;
  from?: string;
  to?: string;
}

export function getMyLeaveRequests(
  query?: MyLeaveRequestsQuery,
): Promise<{ data: LeaveRequest[]; meta: PaginationMeta }> {
  return apiGetWithMeta<LeaveRequest[]>(
    "/leave/requests/me",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getLeaveRequests(
  query?: LeaveRequestListQuery,
): Promise<{ data: LeaveRequest[]; meta: PaginationMeta }> {
  return apiGetWithMeta<LeaveRequest[]>(
    "/leave/requests",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getLeaveRequest(id: string): Promise<LeaveRequest> {
  return apiGet<LeaveRequest>(`/leave/requests/${encodeURIComponent(id)}`);
}

export function applyLeave(input: ApplyLeaveInput): Promise<LeaveRequest> {
  return apiPost<LeaveRequest>("/leave/requests", input);
}

export function approveLeaveRequest(id: string, input: ReviewLeaveInput = {}): Promise<LeaveRequest> {
  return apiPost<LeaveRequest>(`/leave/requests/${encodeURIComponent(id)}/approve`, input);
}

export function rejectLeaveRequest(id: string, input: ReviewLeaveInput = {}): Promise<LeaveRequest> {
  return apiPost<LeaveRequest>(`/leave/requests/${encodeURIComponent(id)}/reject`, input);
}

export function cancelLeaveRequest(id: string): Promise<LeaveRequest> {
  return apiPost<LeaveRequest>(`/leave/requests/${encodeURIComponent(id)}/cancel`);
}
