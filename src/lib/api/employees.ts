import type {
  CreateEmployeeInput,
  CreateEmploymentHistoryInput,
  DeletedFlag,
  Employee,
  EmploymentHistory,
  EmploymentStatus,
  EmploymentType,
  PaginationMeta,
  SortOrder,
  UpdateEmployeeInput,
} from "@/types/api";
import { apiDelete, apiGet, apiGetWithMeta, apiPatch, apiPost } from "./client";

export interface EmployeeListQuery {
  page?: number;
  limit?: number;
  search?: string;
  departmentId?: string;
  designationId?: string;
  managerId?: string;
  employmentStatus?: EmploymentStatus;
  employmentType?: EmploymentType;
  sortBy?:
    | "firstName"
    | "lastName"
    | "employeeCode"
    | "dateOfJoining"
    | "employmentStatus"
    | "createdAt"
    | "updatedAt";
  sortOrder?: SortOrder;
}

export function getEmployees(
  query?: EmployeeListQuery,
): Promise<{ data: Employee[]; meta: PaginationMeta }> {
  return apiGetWithMeta<Employee[]>("/employees", query as Record<string, string | number | boolean | undefined>);
}

export function getMyEmployee(): Promise<Employee> {
  return apiGet<Employee>("/employees/me");
}

export function getEmployee(id: string): Promise<Employee> {
  return apiGet<Employee>(`/employees/${encodeURIComponent(id)}`);
}

export function createEmployee(input: CreateEmployeeInput): Promise<Employee> {
  return apiPost<Employee>("/employees", input);
}

export function updateEmployee(id: string, input: UpdateEmployeeInput): Promise<Employee> {
  return apiPatch<Employee>(`/employees/${encodeURIComponent(id)}`, input);
}

export function deleteEmployee(id: string): Promise<DeletedFlag> {
  return apiDelete<DeletedFlag>(`/employees/${encodeURIComponent(id)}`);
}

export function getEmployeeHistory(
  id: string,
  query?: { page?: number; limit?: number; sortOrder?: SortOrder },
): Promise<{ data: EmploymentHistory[]; meta: PaginationMeta }> {
  return apiGetWithMeta<EmploymentHistory[]>(
    `/employees/${encodeURIComponent(id)}/history`,
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function createEmployeeHistory(
  id: string,
  input: CreateEmploymentHistoryInput,
): Promise<EmploymentHistory> {
  return apiPost<EmploymentHistory>(`/employees/${encodeURIComponent(id)}/history`, input);
}
