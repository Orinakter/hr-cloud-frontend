import type { WorkflowListQuery } from "@/lib/api/workflows";
import type { WorkflowModule, WorkflowRole } from "@/types/api";

export const WORKFLOW_PAGE_SIZE = 10;
export const WORKFLOW_SEARCH_MAX_LENGTH = 100;
export const WORKFLOW_NAME_MIN_LENGTH = 2;
export const WORKFLOW_NAME_MAX_LENGTH = 100;
export const WORKFLOW_STEPS_MIN = 1;
export const WORKFLOW_STEPS_MAX = 5;
export const WORKFLOW_STEP_NAME_MAX_LENGTH = 80;

export const WORKFLOW_ROLE_VALUES = [
  "DEPARTMENT_MANAGER",
  "HR_MANAGER",
  "COMPANY_ADMIN",
] as const satisfies readonly WorkflowRole[];

export type WorkflowRoleValue = (typeof WORKFLOW_ROLE_VALUES)[number];

export function isWorkflowRole(value: string): value is WorkflowRole {
  return (WORKFLOW_ROLE_VALUES as readonly string[]).includes(value);
}

export const WORKFLOW_ROLE_KEYS: Record<WorkflowRole, string> = {
  DEPARTMENT_MANAGER: "roles.DEPARTMENT_MANAGER",
  HR_MANAGER: "roles.HR_MANAGER",
  COMPANY_ADMIN: "roles.COMPANY_ADMIN",
};

export const WORKFLOW_MODULE_VALUES = [
  "LEAVE",
] as const satisfies readonly WorkflowModule[];

export const WORKFLOW_MODULE_KEYS: Record<WorkflowModule, string> = {
  LEAVE: "modules.LEAVE",
};

export const WORKFLOW_SORT_BY_VALUES = [
  "name",
  "createdAt",
  "updatedAt",
] as const satisfies readonly NonNullable<WorkflowListQuery["sortBy"]>[];

export type WorkflowSortBy = (typeof WORKFLOW_SORT_BY_VALUES)[number];

export function isWorkflowSortBy(value: string): value is WorkflowSortBy {
  return (WORKFLOW_SORT_BY_VALUES as readonly string[]).includes(value);
}

export const WORKFLOW_SORT_KEYS: Record<WorkflowSortBy, string> = {
  name: "directory.sort.name",
  createdAt: "directory.sort.createdAt",
  updatedAt: "directory.sort.updatedAt",
};

export const WORKFLOW_ACTIVE_FILTER_VALUES = [
  "all",
  "active",
  "inactive",
] as const;

export type WorkflowActiveFilter =
  (typeof WORKFLOW_ACTIVE_FILTER_VALUES)[number];

export function isWorkflowActiveFilter(
  value: string,
): value is WorkflowActiveFilter {
  return (WORKFLOW_ACTIVE_FILTER_VALUES as readonly string[]).includes(value);
}

export const WORKFLOW_ACTIVE_FILTER_KEYS: Record<WorkflowActiveFilter, string> =
  {
    all: "directory.statusAll",
    active: "directory.statusActive",
    inactive: "directory.statusInactive",
  };

export function isWorkflowSortOrder(value: string): value is "asc" | "desc" {
  return value === "asc" || value === "desc";
}
