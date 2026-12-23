import type { useTranslations } from "next-intl";
import type { GoalListQuery } from "@/lib/api/performance";
import { queryKeys } from "@/lib/queries/keys";
import { formatDateOnly, formatNumber } from "@/lib/utils/format";
import type {
  CreateGoalInput,
  Goal,
  SortOrder,
  UpdateGoalInput,
  UpdateGoalProgressInput,
} from "@/types/api";
import {
  PERFORMANCE_PAGE_SIZE,
  type GoalSortBy,
  type GoalStatusFilter,
} from "./performance-config";
import type { GoalFormValues, GoalProgressFormValues } from "./goal-schemas";

type PerformanceTranslator = ReturnType<typeof useTranslations<"performance">>;

export interface GoalFilters {
  employeeId: string;
  departmentId: string;
  search: string;
  status: GoalStatusFilter;
}

export const EMPTY_GOAL_FILTERS: GoalFilters = {
  employeeId: "",
  departmentId: "",
  search: "",
  status: "all",
};

export interface GoalListQueryInput {
  page: number;
  employeeId: string;
  departmentId: string;
  search: string;
  status: GoalStatusFilter;
  sortBy: GoalSortBy;
  sortOrder: SortOrder;
}

export interface MyGoalListQueryInput {
  page: number;
  search: string;
  status: GoalStatusFilter;
}

export function buildGoalListQuery(input: GoalListQueryInput): GoalListQuery {
  const page = Number.isFinite(input.page) && input.page >= 1 ? Math.floor(input.page) : 1;
  const search = input.search.trim();
  return {
    page,
    limit: PERFORMANCE_PAGE_SIZE,
    ...(input.employeeId ? { employeeId: input.employeeId } : {}),
    ...(input.departmentId ? { departmentId: input.departmentId } : {}),
    ...(input.status !== "all" ? { status: input.status } : {}),
    ...(search ? { search } : {}),
    sortBy: input.sortBy,
    sortOrder: input.sortOrder,
  };
}

export function buildMyGoalListQuery(input: MyGoalListQueryInput) {
  const page = Number.isFinite(input.page) && input.page >= 1 ? Math.floor(input.page) : 1;
  const search = input.search.trim();
  return {
    page,
    limit: PERFORMANCE_PAGE_SIZE,
    ...(input.status !== "all" ? { status: input.status as Exclude<GoalStatusFilter, "all"> } : {}),
    ...(search ? { search } : {}),
  };
}

export function hasGoalFilters(filters: GoalFilters): boolean {
  return (
    filters.employeeId !== "" ||
    filters.departmentId !== "" ||
    filters.search.trim().length > 0 ||
    filters.status !== "all"
  );
}

export function hasMyGoalFilters(filters: {
  search: string;
  status: GoalStatusFilter;
}): boolean {
  return filters.search.trim().length > 0 || filters.status !== "all";
}

export function defaultGoalFormValues(): GoalFormValues {
  return {
    employeeId: "",
    title: "",
    description: "",
    dueDate: "",
    status: "NOT_STARTED",
    progress: "0",
  };
}

export function goalToFormValues(goal: Goal): GoalFormValues {
  return {
    employeeId: goal.employeeId,
    title: goal.title,
    description: goal.description ?? "",
    dueDate: goal.dueDate ?? "",
    status: goal.status,
    progress: String(goal.progress),
  };
}

function normalizeOptionalText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeDueDate(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function parseGoalProgress(value: string): number {
  const trimmed = value.trim();
  return trimmed ? Number(trimmed) : 0;
}

/** Converts validated form values to the `POST /performance/goals` payload. */
export function goalFormValuesToCreateInput(values: GoalFormValues): CreateGoalInput {
  return {
    employeeId: values.employeeId.trim(),
    title: values.title.trim(),
    description: normalizeOptionalText(values.description),
    dueDate: normalizeDueDate(values.dueDate),
    status: values.status,
    progress: parseGoalProgress(values.progress),
  };
}

/** Converts validated form values to the `PATCH /performance/goals/{id}` payload. */
export function goalFormValuesToUpdateInput(values: GoalFormValues): UpdateGoalInput {
  return {
    title: values.title.trim(),
    description: normalizeOptionalText(values.description),
    dueDate: normalizeDueDate(values.dueDate),
    status: values.status,
    progress: parseGoalProgress(values.progress),
  };
}

export function goalToProgressFormValues(goal: Goal): GoalProgressFormValues {
  return { progress: String(goal.progress) };
}

/** Converts validated progress values to the `PATCH /performance/goals/{id}/progress` payload. */
export function goalProgressFormValuesToInput(
  values: GoalProgressFormValues,
): UpdateGoalProgressInput {
  return { progress: parseGoalProgress(values.progress) };
}

export function getGoalInvalidationKeys(options?: { goalId?: string | null }) {
  return [
    queryKeys.performance.goalsAll,
    queryKeys.performance.myGoalsAll,
    ...(options?.goalId ? [queryKeys.performance.goal(options.goalId)] : []),
    queryKeys.analytics.performanceAll,
    queryKeys.analytics.dashboard,
  ] as const;
}

export function formatGoalProgress(
  progress: number,
  locale: string,
  t: PerformanceTranslator,
): string {
  return t("goals.progressValue", {
    progress: formatNumber(progress, locale),
  });
}

export function formatGoalDueDate(
  dueDate: string | null,
  locale: string,
  t: PerformanceTranslator,
): string {
  return dueDate ? formatDateOnly(dueDate, locale) : t("placeholders.notSet");
}
