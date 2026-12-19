import type {
  CreateDepartmentInput,
  CreateDesignationInput,
  DeletedFlag,
  Department,
  Designation,
  PaginationMeta,
  SortOrder,
} from "@/types/api";
import { apiDelete, apiGet, apiGetWithMeta, apiPatch, apiPost } from "./client";

export interface DepartmentListQuery {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: "name" | "createdAt" | "updatedAt";
  sortOrder?: SortOrder;
}

export function getDepartments(
  query?: DepartmentListQuery,
): Promise<{ data: Department[]; meta: PaginationMeta }> {
  return apiGetWithMeta<Department[]>("/departments", query as Record<string, string | number | boolean | undefined>);
}

export function getDepartment(id: string): Promise<Department> {
  return apiGet<Department>(`/departments/${encodeURIComponent(id)}`);
}

export function createDepartment(input: CreateDepartmentInput): Promise<Department> {
  return apiPost<Department>("/departments", input);
}

export function updateDepartment(id: string, input: Partial<CreateDepartmentInput>): Promise<Department> {
  return apiPatch<Department>(`/departments/${encodeURIComponent(id)}`, input);
}

export function deleteDepartment(id: string): Promise<DeletedFlag> {
  return apiDelete<DeletedFlag>(`/departments/${encodeURIComponent(id)}`);
}

export interface DesignationListQuery {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: "title" | "createdAt" | "updatedAt";
  sortOrder?: SortOrder;
}

export function getDesignations(
  query?: DesignationListQuery,
): Promise<{ data: Designation[]; meta: PaginationMeta }> {
  return apiGetWithMeta<Designation[]>("/designations", query as Record<string, string | number | boolean | undefined>);
}

export function getDesignation(id: string): Promise<Designation> {
  return apiGet<Designation>(`/designations/${encodeURIComponent(id)}`);
}

export function createDesignation(input: CreateDesignationInput): Promise<Designation> {
  return apiPost<Designation>("/designations", input);
}

export function updateDesignation(
  id: string,
  input: Partial<CreateDesignationInput>,
): Promise<Designation> {
  return apiPatch<Designation>(`/designations/${encodeURIComponent(id)}`, input);
}

export function deleteDesignation(id: string): Promise<DeletedFlag> {
  return apiDelete<DeletedFlag>(`/designations/${encodeURIComponent(id)}`);
}
