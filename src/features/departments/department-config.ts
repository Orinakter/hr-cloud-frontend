import type { DepartmentListQuery } from "@/lib/api/departments";
import type { EmployeeListQuery } from "@/lib/api/employees";

export const DEPARTMENT_PAGE_SIZE = 10;
export const DEPARTMENT_LOOKUP_PAGE_SIZE = 100;

export const DEPARTMENT_SORT_BY_VALUES = [
  "name",
  "createdAt",
  "updatedAt",
] as const satisfies readonly NonNullable<DepartmentListQuery["sortBy"]>[];

export type DepartmentSortBy = (typeof DEPARTMENT_SORT_BY_VALUES)[number];

export function isDepartmentSortBy(value: string): value is DepartmentSortBy {
  return (DEPARTMENT_SORT_BY_VALUES as readonly string[]).includes(value);
}

export const DEPARTMENT_SORT_KEYS: Record<DepartmentSortBy, string> = {
  name: "directory.sort.name",
  createdAt: "directory.sort.createdAt",
  updatedAt: "directory.sort.updatedAt",
};

export const DEPARTMENT_MANAGER_OPTIONS_QUERY = {
  page: 1,
  limit: DEPARTMENT_LOOKUP_PAGE_SIZE,
  sortBy: "firstName",
  sortOrder: "asc",
} as const satisfies EmployeeListQuery;
