"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Eye,
  Pencil,
  Plus,
  Target,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { Pagination } from "@/components/shared/pagination";
import { SearchInput } from "@/components/shared/search-input";
import { getDepartments } from "@/lib/api/departments";
import { getEmployees } from "@/lib/api/employees";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { deleteGoal, getGoals, type GoalListQuery } from "@/lib/api/performance";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate } from "@/lib/utils/format";
import type { Goal, SortOrder } from "@/types/api";
import {
  GOAL_STATUS_KEYS,
  GOAL_STATUS_BADGE,
  GOAL_STATUS_FILTER_VALUES,
  GOAL_SORT_KEYS,
  GOAL_SORT_BY_VALUES,
  isGoalSortBy,
  isGoalStatusFilter,
  REVIEW_DEPARTMENT_OPTIONS_QUERY,
  REVIEW_EMPLOYEE_OPTIONS_QUERY,
  type GoalSortBy,
  type GoalStatusFilter,
} from "./performance-config";
import { resolvePerformanceError } from "./performance-errors";
import {
  PerformanceAccessState,
  PerformanceFeatureState,
  PerformanceSkeleton,
} from "./performance-states";
import { GoalDetailSheet } from "./goal-detail-sheet";
import { GoalFormSheet } from "./goal-form-sheet";
import { GoalProgressSheet } from "./goal-progress-sheet";
import {
  buildGoalListQuery,
  formatGoalDueDate,
  formatGoalProgress,
  getGoalInvalidationKeys,
  hasGoalFilters,
} from "./goal-utils";

const ALL_VALUE = "__all__";

export function PerformanceGoalsDirectory() {
  const t = useTranslations("performance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  const canRead = can(PERMISSIONS.PERFORMANCE_READ);
  const canManage = can(PERMISSIONS.PERFORMANCE_MANAGE);
  const canSelf = can(PERMISSIONS.PERFORMANCE_SELF);
  const canReadEmployees = can(PERMISSIONS.EMPLOYEE_READ);
  const canReadDepartments = can(PERMISSIONS.DEPARTMENT_READ);
  const featureEnabled = !isLoading && (!overview || hasFeature("performance"));

  const [searchInput, setSearchInput] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [statusFilter, setStatusFilter] = useState<GoalStatusFilter>("all");
  const [sortBy, setSortBy] = useState<GoalSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [detailGoalId, setDetailGoalId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Goal | null>(null);
  const [progressTarget, setProgressTarget] = useState<Goal | null>(null);
  const [actionError, setActionError] = useState<{
    title: string;
    message: string;
  } | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch = searchInput.trim() === "" ? "" : debouncedSearch.trim();

  const hasFilters = hasGoalFilters({
    employeeId,
    departmentId,
    search: searchInput,
    status: statusFilter,
  });

  const queryParams = useMemo<GoalListQuery>(
    () =>
      buildGoalListQuery({
        page,
        employeeId,
        departmentId,
        search: committedSearch,
        status: statusFilter,
        sortBy,
        sortOrder,
      }),
    [
      committedSearch,
      departmentId,
      employeeId,
      page,
      sortBy,
      sortOrder,
      statusFilter,
    ],
  );

  const goalsQuery = useQuery({
    queryKey: queryKeys.performance.goals(queryParams),
    queryFn: () => getGoals(queryParams),
    enabled: canRead && featureEnabled,
    retry: false,
    staleTime: 30_000,
  });

  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list(REVIEW_EMPLOYEE_OPTIONS_QUERY),
    queryFn: () => getEmployees({ ...REVIEW_EMPLOYEE_OPTIONS_QUERY }),
    enabled: canRead && featureEnabled && canReadEmployees,
    retry: false,
    staleTime: 60_000,
  });

  const departmentsQuery = useQuery({
    queryKey: queryKeys.departments.list(REVIEW_DEPARTMENT_OPTIONS_QUERY),
    queryFn: () => getDepartments({ ...REVIEW_DEPARTMENT_OPTIONS_QUERY }),
    enabled: canRead && featureEnabled && canReadDepartments,
    retry: false,
    staleTime: 60_000,
  });

  const deleteMutation = useMutation({
    mutationFn: (goal: Goal) => deleteGoal(goal.id),
    onSuccess: async (_result, goal) => {
      setActionError(null);
      const keys = getGoalInvalidationKeys({ goalId: goal.id });
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(t("goalLifecycle.deleted"));
      if (detailGoalId === goal.id) {
        setDetailGoalId(null);
      }
      if (page > 1 && (goalsQuery.data?.data.length ?? 0) <= 1) {
        setPage(page - 1);
      }
    },
  });

  const header = {
    eyebrow: t("goalsHeader.eyebrow"),
    title: t("goalsHeader.title"),
    description: t("goalsHeader.description"),
  };

  if (!canRead) {
    return (
      <PerformanceAccessState
        header={header}
        title={t("goals.accessTitle")}
        description={t("goals.accessDescription")}
      />
    );
  }

  if (isLoading && !overview) {
    return <PerformanceSkeleton header={header} loadingLabel={t("goals.loading")} />;
  }

  if (overview && !hasFeature("performance")) {
    return <PerformanceFeatureState header={header} />;
  }

  if (goalsQuery.isError && isFeatureUnavailableError(goalsQuery.error)) {
    return <PerformanceFeatureState header={header} />;
  }

  if (goalsQuery.isError && isForbiddenError(goalsQuery.error)) {
    return (
      <PerformanceAccessState
        header={header}
        title={t("goals.accessTitle")}
        description={t("goals.accessDescription")}
      />
    );
  }

  function clearFilters() {
    setSearchInput("");
    setEmployeeId("");
    setDepartmentId("");
    setStatusFilter("all");
    setPage(1);
  }

  function openCreate() {
    setEditingGoal(null);
    setActionError(null);
    setFormOpen(true);
  }

  function openEdit(goal: Goal) {
    setDetailGoalId(null);
    setActionError(null);
    setEditingGoal(goal);
    setFormOpen(true);
  }

  function openDelete(goal: Goal) {
    setDetailGoalId(null);
    setActionError(null);
    setDeleteTarget(goal);
  }

  function openProgress(goal: Goal) {
    setDetailGoalId(null);
    setActionError(null);
    setProgressTarget(goal);
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingGoal(null);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) {
      return;
    }
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(deleteTarget);
    } catch (error) {
      const message = resolvePerformanceError(error, t);
      setActionError({
        title: t("goalLifecycle.deleteErrorTitle"),
        message,
      });
      toast.error(message);
      throw error;
    }
  }

  const rows = goalsQuery.data?.data ?? [];
  const meta = goalsQuery.data?.meta;
  const employeeOptions = employeesQuery.data?.data ?? [];
  const departmentOptions = departmentsQuery.data?.data ?? [];

  const columns: DataTableColumn<Goal>[] = [
    {
      id: "goal",
      header: t("goals.columns.goal"),
      cell: (goal) => (
        <div className="min-w-0 space-y-0.5">
          <button
            type="button"
            onClick={() => setDetailGoalId(goal.id)}
            className="max-w-[16rem] truncate text-left text-sm font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {goal.title}
          </button>
          {goal.description ? (
            <p className="max-w-[16rem] truncate text-xs text-muted-foreground">
              {goal.description}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      id: "employee",
      header: t("goals.columns.employee"),
      cell: (goal) => (
        <div className="min-w-0 space-y-0.5">
          <p className="max-w-[12rem] truncate text-sm font-medium text-foreground">
            {goal.employee.fullName}
          </p>
          <p className="truncate text-xs tabular-nums text-muted-foreground">
            {goal.employee.employeeCode}
            {goal.employee.department ? ` · ${goal.employee.department.name}` : ""}
          </p>
        </div>
      ),
    },
    {
      id: "dueDate",
      header: t("goals.columns.dueDate"),
      hideOnMobile: true,
      cell: (goal) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
          {formatGoalDueDate(goal.dueDate, locale, t)}
        </span>
      ),
    },
    {
      id: "progress",
      header: t("goals.columns.progress"),
      cell: (goal) => (
        <div className="flex min-w-[6.5rem] flex-col gap-1">
          <span className="text-sm font-medium tabular-nums text-foreground">
            {formatGoalProgress(goal.progress, locale, t)}
          </span>
          <span
            aria-hidden="true"
            className="h-1.5 w-full overflow-hidden rounded-full bg-surface-secondary"
          >
            <span
              className="block h-full rounded-full bg-primary"
              style={{ width: `${goal.progress}%` }}
            />
          </span>
        </div>
      ),
    },
    {
      id: "status",
      header: t("goals.columns.status"),
      cell: (goal) => (
        <Badge variant={GOAL_STATUS_BADGE[goal.status]}>
          {t(GOAL_STATUS_KEYS[goal.status])}
        </Badge>
      ),
    },
    {
      id: "updated",
      header: t("goals.columns.updated"),
      hideOnMobile: true,
      cell: (goal) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(goal.updatedAt, locale)}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("goals.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (goal) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setDetailGoalId(goal.id)}
            aria-label={t("goals.rowActions.view", {
              name: goal.employee.fullName,
            })}
          >
            <Eye aria-hidden="true" />
          </Button>
          {canSelf && goal.status !== "CANCELLED" ? (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => openProgress(goal)}
              aria-label={t("goals.rowActions.updateProgress", {
                name: goal.employee.fullName,
              })}
            >
              <TrendingUp aria-hidden="true" />
            </Button>
          ) : null}
          {canManage ? (
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => openEdit(goal)}
                aria-label={t("goals.rowActions.edit", {
                  name: goal.employee.fullName,
                })}
              >
                <Pencil aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-danger-strong hover:bg-danger-subtle"
                onClick={() => openDelete(goal)}
                aria-label={t("goals.rowActions.delete", {
                  name: goal.employee.fullName,
                })}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </>
          ) : null}
        </div>
      ),
    },
  ];

  const emptyState = hasFilters ? (
    <EmptyState
      icon={Target}
      title={t("goals.noMatchesTitle")}
      description={t("goals.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("goals.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={Target}
      title={t("goals.emptyTitle")}
      description={t("goals.emptyDescription")}
      action={
        canManage ? (
          <Button onClick={openCreate}>
            <Plus aria-hidden="true" />
            {t("goals.add")}
          </Button>
        ) : undefined
      }
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              value={searchInput}
              onChange={(value) => {
                setSearchInput(value);
                setPage(1);
              }}
              placeholder={t("goals.searchPlaceholder")}
              ariaLabel={t("goals.searchLabel")}
            />
            <div className="flex flex-wrap items-center gap-2">
              {hasFilters ? (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  <X aria-hidden="true" />
                  {t("goals.clearFilters")}
                </Button>
              ) : null}
              {canManage ? (
                <Button size="sm" onClick={openCreate}>
                  <Plus aria-hidden="true" />
                  {t("goals.add")}
                </Button>
              ) : null}
            </div>
          </div>

          <div
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
            role="group"
            aria-label={t("goals.filtersLabel")}
          >
            {canReadEmployees ? (
              <FormField htmlFor="goal-filter-employee" label={t("goals.employeeLabel")}>
                <Select
                  value={employeeId || ALL_VALUE}
                  onValueChange={(value) => {
                    setEmployeeId(value === ALL_VALUE ? "" : value);
                    setPage(1);
                  }}
                >
                  <SelectTrigger
                    id="goal-filter-employee"
                    aria-label={t("goals.employeeLabel")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_VALUE}>{t("goals.allEmployees")}</SelectItem>
                    {employeeOptions.map((employee) => (
                      <SelectItem key={employee.id} value={employee.id}>
                        {employee.fullName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            ) : null}

            {canReadDepartments ? (
              <FormField
                htmlFor="goal-filter-department"
                label={t("goals.departmentLabel")}
              >
                <Select
                  value={departmentId || ALL_VALUE}
                  onValueChange={(value) => {
                    setDepartmentId(value === ALL_VALUE ? "" : value);
                    setPage(1);
                  }}
                >
                  <SelectTrigger
                    id="goal-filter-department"
                    aria-label={t("goals.departmentLabel")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_VALUE}>
                      {t("goals.allDepartments")}
                    </SelectItem>
                    {departmentOptions.map((department) => (
                      <SelectItem key={department.id} value={department.id}>
                        {department.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            ) : null}

            <FormField htmlFor="goal-filter-status" label={t("goals.statusLabel")}>
              <Select
                value={statusFilter}
                onValueChange={(value) => {
                  if (isGoalStatusFilter(value)) {
                    setStatusFilter(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="goal-filter-status"
                  aria-label={t("goals.statusLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GOAL_STATUS_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === "all"
                        ? t("goals.allStatuses")
                        : t(GOAL_STATUS_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="goal-filter-sort-by" label={t("goals.sortByLabel")}>
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  if (isGoalSortBy(value)) {
                    setSortBy(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="goal-filter-sort-by"
                  aria-label={t("goals.sortByLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GOAL_SORT_BY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(GOAL_SORT_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="goal-filter-sort-order" label={t("goals.sortOrderLabel")}>
              <Select
                value={sortOrder}
                onValueChange={(value) => {
                  if (value === "asc" || value === "desc") {
                    setSortOrder(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="goal-filter-sort-order"
                  aria-label={t("goals.sortOrderLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">{t("goals.order.ascending")}</SelectItem>
                  <SelectItem value="desc">{t("goals.order.descending")}</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>
        </CardContent>
      </Card>

      {actionError ? (
        <Alert tone="danger">
          <AlertTitle>{actionError.title}</AlertTitle>
          <AlertDescription>{actionError.message}</AlertDescription>
        </Alert>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(goal) => goal.id}
        isLoading={goalsQuery.isLoading}
        caption={t("goals.caption")}
        errorState={
          goalsQuery.isError ? (
            <ErrorState
              title={t("goals.errorTitle")}
              description={
                goalsQuery.error
                  ? resolvePerformanceError(goalsQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void goalsQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          ) : undefined
        }
        emptyState={emptyState}
        footer={
          meta ? (
            <Pagination
              meta={meta}
              onPageChange={setPage}
              disabled={goalsQuery.isFetching}
            />
          ) : undefined
        }
      />

      <GoalDetailSheet
        goalId={detailGoalId}
        onOpenChange={(open) => {
          if (!open) {
            setDetailGoalId(null);
          }
        }}
        canManage={canManage}
        canUpdateProgress={canSelf}
        onEdit={canManage ? openEdit : undefined}
        onDelete={canManage ? openDelete : undefined}
        onUpdateProgress={canSelf ? openProgress : undefined}
      />

      {canManage ? (
        <GoalFormSheet
          open={formOpen}
          onOpenChange={handleFormOpenChange}
          goal={editingGoal}
          onSaved={() => setPage(1)}
        />
      ) : null}

      {canSelf ? (
        <GoalProgressSheet
          goal={progressTarget}
          onOpenChange={(open) => {
            if (!open) {
              setProgressTarget(null);
            }
          }}
        />
      ) : null}

      {canManage ? (
        <ConfirmDialog
          open={deleteTarget !== null}
          onOpenChange={(open) => {
            if (!open) {
              setDeleteTarget(null);
            }
          }}
          title={t("goalLifecycle.deleteTitle", {
            name: deleteTarget?.employee.fullName ?? "",
          })}
          description={t("goalLifecycle.deleteDescription", {
            name: deleteTarget?.employee.fullName ?? "",
          })}
          confirmLabel={t("goalLifecycle.deleteConfirm")}
          cancelLabel={tCommon("cancel")}
          workingLabel={t("goalLifecycle.deleteWorking")}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}
