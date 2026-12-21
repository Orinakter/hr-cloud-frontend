import { getDepartments } from "@/lib/api/departments";
import type { Department } from "@/types/api";

export const DEPARTMENT_HEADCOUNT_PAGE_SIZE = 100;

/**
 * Loads every department page so organization headcount totals stay accurate
 * even when the organization has more departments than a single API page.
 */
export async function getAllDepartments(): Promise<Department[]> {
  const first = await getDepartments({
    page: 1,
    limit: DEPARTMENT_HEADCOUNT_PAGE_SIZE,
    sortBy: "name",
    sortOrder: "asc",
  });
  const departments = [...first.data];
  const totalPages = Math.max(1, first.meta.totalPages);
  for (let page = 2; page <= totalPages; page += 1) {
    const next = await getDepartments({
      page,
      limit: DEPARTMENT_HEADCOUNT_PAGE_SIZE,
      sortBy: "name",
      sortOrder: "asc",
    });
    departments.push(...next.data);
  }
  return departments;
}
