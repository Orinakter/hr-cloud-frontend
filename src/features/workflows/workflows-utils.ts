import type { useTranslations } from "next-intl";
import type { WorkflowListQuery } from "@/lib/api/workflows";
import { queryKeys } from "@/lib/queries/keys";
import type {
  CreateWorkflowInput,
  SortOrder,
  Workflow,
  WorkflowModule,
  WorkflowRole,
  WorkflowStep,
} from "@/types/api";
import {
  WORKFLOW_MODULE_KEYS,
  WORKFLOW_PAGE_SIZE,
  WORKFLOW_ROLE_KEYS,
  type WorkflowActiveFilter,
  type WorkflowSortBy,
} from "./workflows-config";
import type { WorkflowFormValues } from "./workflows-schemas";

type WorkflowsTranslator = ReturnType<typeof useTranslations<"workflows">>;

export interface WorkflowListFilters {
  search: string;
  activeFilter: WorkflowActiveFilter;
}

export interface WorkflowListQueryInput extends WorkflowListFilters {
  page: number;
  sortBy: WorkflowSortBy;
  sortOrder: SortOrder;
}

export function buildWorkflowListQuery(
  options: WorkflowListQueryInput,
): WorkflowListQuery {
  const page =
    Number.isFinite(options.page) && options.page >= 1
      ? Math.floor(options.page)
      : 1;
  const search = options.search.trim();
  return {
    page,
    limit: WORKFLOW_PAGE_SIZE,
    ...(search ? { search } : {}),
    ...(options.activeFilter === "all"
      ? {}
      : { isActive: options.activeFilter === "active" }),
    sortBy: options.sortBy,
    sortOrder: options.sortOrder,
  };
}

export function hasWorkflowFilters(filters: WorkflowListFilters): boolean {
  return filters.search.trim().length > 0 || filters.activeFilter !== "all";
}

export function getWorkflowInvalidationKeys(
  workflowId?: string | null,
): readonly (readonly unknown[])[] {
  const keys: (readonly unknown[])[] = [queryKeys.workflows.all];
  if (workflowId) {
    keys.push(queryKeys.workflows.detail(workflowId));
  }
  return keys;
}

export function defaultWorkflowFormValues(): WorkflowFormValues {
  return {
    name: "",
    steps: [{ role: "DEPARTMENT_MANAGER", name: "" }],
    isActive: true,
  };
}

export function workflowToFormValues(
  workflow?: Workflow | null,
): WorkflowFormValues {
  if (!workflow) {
    return defaultWorkflowFormValues();
  }
  return {
    name: workflow.name,
    steps:
      workflow.steps.length > 0
        ? workflow.steps.map((step) => ({
            role: step.role,
            name: step.name ?? "",
          }))
        : [{ role: "DEPARTMENT_MANAGER", name: "" }],
    isActive: workflow.isActive,
  };
}

export function workflowFormValuesToSteps(
  values: WorkflowFormValues,
): WorkflowStep[] {
  return values.steps.map((step) => {
    const name = step.name.trim();
    return name ? { role: step.role, name } : { role: step.role };
  });
}

export function workflowFormValuesToCreateInput(
  values: WorkflowFormValues,
): CreateWorkflowInput {
  return {
    name: values.name.trim(),
    module: "LEAVE",
    steps: workflowFormValuesToSteps(values),
    isActive: values.isActive,
  };
}

export function workflowFormValuesToUpdateInput(
  values: WorkflowFormValues,
): Partial<CreateWorkflowInput> {
  return {
    name: values.name.trim(),
    steps: workflowFormValuesToSteps(values),
    isActive: values.isActive,
  };
}

export function getWorkflowRoleLabel(
  role: WorkflowRole,
  t: WorkflowsTranslator,
): string {
  return t(WORKFLOW_ROLE_KEYS[role]);
}

export function getWorkflowModuleLabel(
  module: WorkflowModule,
  t: WorkflowsTranslator,
): string {
  return t(WORKFLOW_MODULE_KEYS[module]);
}

export function formatWorkflowStep(
  step: WorkflowStep,
  t: WorkflowsTranslator,
): string {
  const roleLabel = getWorkflowRoleLabel(step.role, t);
  return step.name
    ? t("directory.stepWithName", { role: roleLabel, name: step.name })
    : roleLabel;
}

export function formatWorkflowSteps(
  steps: readonly WorkflowStep[],
  t: WorkflowsTranslator,
): string {
  if (steps.length === 0) {
    return t("directory.noSteps");
  }
  return steps.map((step) => formatWorkflowStep(step, t)).join(" → ");
}
