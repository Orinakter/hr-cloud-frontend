"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, Target, TrendingUp, UserRound, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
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
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SearchInput } from "@/components/shared/search-input";
import { isApiError, isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { getMyGoals } from "@/lib/api/performance";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate } from "@/lib/utils/format";
import type { Goal } from "@/types/api";
import {
  GOAL_STATUS_BADGE,
  GOAL_STATUS_FILTER_VALUES,
  GOAL_STATUS_KEYS,
  isGoalStatusFilter,
  type GoalStatusFilter,
} from "./performance-config";
import { resolvePerformanceError } from "./performance-errors";
import {
  PerformanceFeatureState,
  PerformanceSkeleton,
} from "./performance-states";
import { GoalDetailSheet } from "./goal-detail-sheet";
import { GoalProgressSheet } from "./goal-progress-sheet";
import {
  buildMyGoalListQuery,
  formatGoalDueDate,
  formatGoalProgress,
  hasMyGoalFilters,
} from "./goal-utils";

export function MyGoalsSection() {
  const t = useTranslations("performance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can, user } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  const canSelf = can(PERMISSIONS.PERFORMANCE_SELF);
  const featureEnabled = !isLoading && (!overview || hasFeature("performance"));
  const profileMissing = Boolean(user) && !user?.employeeId;

  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<GoalStatusFilter>("all");
  const [page, setPage] = useState(1);
  const [detailGoalId, setDetailGoalId] = useState<string | null>(null);
  const [progressTarget, setProgressTarget] = useState<Goal | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch = searchInput.trim() === "" ? "" : debouncedSearch.trim();

  const hasFilters = hasMyGoalFilters({
    search: searchInput,
    status: statusFilter,
  });

  const queryParams = useMemo(
    () =>
      buildMyGoalListQuery({
        page,
        search: committedSearch,
        status: statusFilter,
      }),
    [committedSearch, page, statusFilter],
  );

  const myGoalsQuery = useQuery({
    queryKey: queryKeys.performance.myGoals(queryParams),
    queryFn: () => getMyGoals(queryParams),
    enabled: canSelf && featureEnabled && !profileMissing,
    retry: false,
    staleTime: 30_000,
  });

  const header = {
    eyebrow: t("myGoalsHeader.eyebrow"),
    title: t("myGoalsHeader.title"),
    description: t("myGoalsHeader.description"),
  };

  if (!canSelf) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow={header.eyebrow}
          title={header.title}
          description={header.description}
        />
      </div>
    );
  }

  if (isLoading && !overview) {
    return <PerformanceSkeleton header={header} loadingLabel={t("myGoals.loading")} />;
  }

  if (overview && !hasFeature("performance")) {
    return <PerformanceFeatureState header={header} />;
  }

  if (myGoalsQuery.isError && isFeatureUnavailableError(myGoalsQuery.error)) {
    return <PerformanceFeatureState header={header} />;
  }

  if (myGoalsQuery.isError && isForbiddenError(myGoalsQuery.error)) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow={header.eyebrow}
          title={header.title}
          description={header.description}
        />
      </div>
    );
  }

  const backendProfileRequired =
    myGoalsQuery.isError &&
    isApiError(myGoalsQuery.error) &&
    myGoalsQuery.error.code === "EMPLOYEE_PROFILE_REQUIRED";

  function clearFilters() {
    setSearchInput("");
    setStatusFilter("all");
    setPage(1);
  }

  function openProgress(goal: Goal) {
    setDetailGoalId(null);
    setProgressTarget(goal);
  }

  const rows = myGoalsQuery.data?.data ?? [];
  const meta = myGoalsQuery.data?.meta;

  const columns: DataTableColumn<Goal>[] = [
    {
      id: "goal",
      header: t("myGoals.columns.goal"),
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
      id: "dueDate",
      header: t("myGoals.columns.dueDate"),
      hideOnMobile: true,
      cell: (goal) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
          {formatGoalDueDate(goal.dueDate, locale, t)}
        </span>
      ),
    },
    {
      id: "progress",
      header: t("myGoals.columns.progress"),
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
      header: t("myGoals.columns.status"),
      cell: (goal) => (
        <Badge variant={GOAL_STATUS_BADGE[goal.status]}>
          {t(GOAL_STATUS_KEYS[goal.status])}
        </Badge>
      ),
    },
    {
      id: "updated",
      header: t("myGoals.columns.updated"),
      hideOnMobile: true,
      cell: (goal) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(goal.updatedAt, locale)}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("myGoals.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (goal) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setDetailGoalId(goal.id)}
            aria-label={t("myGoals.rowActions.view", { title: goal.title })}
          >
            <Eye aria-hidden="true" />
          </Button>
          {goal.status !== "CANCELLED" ? (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => openProgress(goal)}
              aria-label={t("myGoals.rowActions.updateProgress", {
                title: goal.title,
              })}
            >
              <TrendingUp aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  const emptyState = hasFilters ? (
    <EmptyState
      icon={Target}
      title={t("myGoals.noMatchesTitle")}
      description={t("myGoals.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("myGoals.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={Target}
      title={t("myGoals.emptyTitle")}
      description={t("myGoals.emptyDescription")}
    />
  );

  if (profileMissing || backendProfileRequired) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow={header.eyebrow}
          title={header.title}
          description={header.description}
        />
        <Card>
          <EmptyState
            icon={UserRound}
            title={t("myGoals.profileRequiredTitle")}
            description={t("myGoals.profileRequiredDescription")}
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={header.eyebrow}
        title={header.title}
        description={header.description}
      />

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              value={searchInput}
              onChange={(value) => {
                setSearchInput(value);
                setPage(1);
              }}
              placeholder={t("myGoals.searchPlaceholder")}
              ariaLabel={t("myGoals.searchLabel")}
            />
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X aria-hidden="true" />
                {t("myGoals.clearFilters")}
              </Button>
            ) : null}
          </div>

          <div
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
            role="group"
            aria-label={t("myGoals.filtersLabel")}
          >
            <FormField htmlFor="my-goal-filter-status" label={t("myGoals.statusLabel")}>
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
                  id="my-goal-filter-status"
                  aria-label={t("myGoals.statusLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GOAL_STATUS_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === "all"
                        ? t("myGoals.allStatuses")
                        : t(GOAL_STATUS_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(goal) => goal.id}
        isLoading={myGoalsQuery.isLoading}
        caption={t("myGoals.caption")}
        errorState={
          myGoalsQuery.isError ? (
            <ErrorState
              title={t("myGoals.errorTitle")}
              description={
                myGoalsQuery.error
                  ? resolvePerformanceError(myGoalsQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void myGoalsQuery.refetch()}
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
              disabled={myGoalsQuery.isFetching}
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
        canUpdateProgress
        onUpdateProgress={openProgress}
      />

      <GoalProgressSheet
        goal={progressTarget}
        onOpenChange={(open) => {
          if (!open) {
            setProgressTarget(null);
          }
        }}
      />
    </div>
  );
}
