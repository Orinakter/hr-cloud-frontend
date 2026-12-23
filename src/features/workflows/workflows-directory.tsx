"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  GitBranch,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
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
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import {
  deleteWorkflow,
  getWorkflows,
  type WorkflowListQuery,
} from "@/lib/api/workflows";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate } from "@/lib/utils/format";
import type { SortOrder, Workflow } from "@/types/api";
import {
  WORKFLOW_ACTIVE_FILTER_KEYS,
  WORKFLOW_ACTIVE_FILTER_VALUES,
  WORKFLOW_SEARCH_MAX_LENGTH,
  WORKFLOW_SORT_BY_VALUES,
  WORKFLOW_SORT_KEYS,
  isWorkflowActiveFilter,
  isWorkflowSortBy,
  isWorkflowSortOrder,
  type WorkflowActiveFilter,
  type WorkflowSortBy,
} from "./workflows-config";
import { resolveWorkflowError } from "./workflows-errors";
import { WorkflowFormSheet } from "./workflows-form-sheet";
import {
  buildWorkflowListQuery,
  formatWorkflowSteps,
  getWorkflowInvalidationKeys,
  getWorkflowModuleLabel,
  hasWorkflowFilters,
} from "./workflows-utils";

export function WorkflowsDirectory() {
  const t = useTranslations("workflows");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const {
    overview,
    hasFeature,
    isLoading: subscriptionLoading,
  } = useSubscription();

  const canManage = can(PERMISSIONS.WORKFLOW_MANAGE);
  const featureEnabled =
    !subscriptionLoading && (!overview || hasFeature("workflows"));

  const [searchInput, setSearchInput] = useState("");
  const [activeFilter, setActiveFilter] =
    useState<WorkflowActiveFilter>("all");
  const [sortBy, setSortBy] = useState<WorkflowSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingWorkflow, setEditingWorkflow] = useState<Workflow | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<Workflow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch =
    searchInput.trim() === "" ? "" : debouncedSearch.trim();

  const hasFilters = hasWorkflowFilters({
    search: searchInput,
    activeFilter,
  });

  const queryParams = useMemo<WorkflowListQuery>(
    () =>
      buildWorkflowListQuery({
        page,
        search: committedSearch,
        activeFilter,
        sortBy,
        sortOrder,
      }),
    [activeFilter, committedSearch, page, sortBy, sortOrder],
  );

  const workflowsQuery = useQuery({
    queryKey: queryKeys.workflows.list(queryParams),
    queryFn: () => getWorkflows(queryParams),
    enabled: featureEnabled,
    retry: false,
    staleTime: 30_000,
  });

  const deleteMutation = useMutation({
    mutationFn: (workflow: Workflow) => deleteWorkflow(workflow.id),
    onSuccess: async (_result, workflow) => {
      setDeleteError(null);
      const keys = getWorkflowInvalidationKeys(workflow.id);
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(t("delete.deleted"));
      if (page > 1 && (workflowsQuery.data?.data.length ?? 0) <= 1) {
        setPage(page - 1);
      }
    },
  });

  if (
    workflowsQuery.isError &&
    isFeatureUnavailableError(workflowsQuery.error)
  ) {
    return (
      <FeatureLockedCard
        title={t("access.featureTitle")}
        description={t("access.featureDescription")}
        actionLabel={t("access.featureAction")}
        actionHref="/settings/subscription"
      />
    );
  }

  if (workflowsQuery.isError && isForbiddenError(workflowsQuery.error)) {
    return (
      <Card>
        <EmptyState
          icon={ShieldAlert}
          title={t("access.title")}
          description={t("access.description")}
          action={
            <Button asChild variant="outline">
              <Link href="/dashboard">{t("access.action")}</Link>
            </Button>
          }
        />
      </Card>
    );
  }

  function clearFilters() {
    setSearchInput("");
    setActiveFilter("all");
    setPage(1);
    setDeleteError(null);
  }

  function openCreate() {
    setEditingWorkflow(null);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openEdit(workflow: Workflow) {
    setEditingWorkflow(workflow);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openDelete(workflow: Workflow) {
    setDeleteError(null);
    setDeleteTarget(workflow);
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingWorkflow(null);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) {
      return;
    }
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(deleteTarget);
    } catch (error) {
      const message = resolveWorkflowError(error, t);
      setDeleteError(message);
      toast.error(message);
      throw error;
    }
  }

  const rows = workflowsQuery.data?.data ?? [];
  const meta = workflowsQuery.data?.meta;

  const columns: DataTableColumn<Workflow>[] = [
    {
      id: "name",
      header: t("directory.columns.name"),
      cell: (workflow) => (
        <div className="min-w-0 space-y-0.5">
          <p className="max-w-[14rem] truncate text-sm font-semibold text-foreground">
            {workflow.name}
          </p>
        </div>
      ),
    },
    {
      id: "steps",
      header: t("directory.columns.steps"),
      cell: (workflow) => (
        <span className="block max-w-[18rem] text-sm leading-relaxed text-muted-foreground">
          {formatWorkflowSteps(workflow.steps, t)}
        </span>
      ),
    },
    {
      id: "module",
      header: t("directory.columns.module"),
      hideOnMobile: true,
      cell: (workflow) => (
        <Badge variant="info">
          {getWorkflowModuleLabel(workflow.module, t)}
        </Badge>
      ),
    },
    {
      id: "status",
      header: t("directory.columns.status"),
      cell: (workflow) => (
        <Badge variant={workflow.isActive ? "success" : "muted"}>
          {workflow.isActive ? t("status.active") : t("status.inactive")}
        </Badge>
      ),
    },
    {
      id: "updated",
      header: t("directory.columns.updated"),
      hideOnMobile: true,
      cell: (workflow) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
          {formatDate(workflow.updatedAt, locale, {
            year: "numeric",
            month: "short",
            day: "numeric",
          })}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("directory.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (workflow) =>
        canManage ? (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => openEdit(workflow)}
              aria-label={t("directory.rowActions.edit", {
                name: workflow.name,
              })}
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-danger-strong hover:bg-danger-subtle"
              onClick={() => openDelete(workflow)}
              aria-label={t("directory.rowActions.delete", {
                name: workflow.name,
              })}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        ) : (
          <span className="text-sm text-muted-foreground" aria-hidden="true">
            -
          </span>
        ),
    },
  ];

  const emptyState = hasFilters ? (
    <EmptyState
      icon={GitBranch}
      title={t("directory.noMatchesTitle")}
      description={t("directory.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("directory.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={GitBranch}
      title={t("directory.emptyTitle")}
      description={t("directory.emptyDescription")}
      action={
        canManage ? (
          <Button onClick={openCreate}>
            <Plus aria-hidden="true" />
            {t("directory.add")}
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
                setSearchInput(value.slice(0, WORKFLOW_SEARCH_MAX_LENGTH));
                setPage(1);
                setDeleteError(null);
              }}
              placeholder={t("directory.searchPlaceholder")}
              ariaLabel={t("directory.searchLabel")}
            />
            <div className="flex flex-wrap items-center gap-2">
              {hasFilters ? (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  <X aria-hidden="true" />
                  {t("directory.clearFilters")}
                </Button>
              ) : null}
              {canManage ? (
                <Button size="sm" onClick={openCreate}>
                  <Plus aria-hidden="true" />
                  {t("directory.add")}
                </Button>
              ) : null}
            </div>
          </div>

          <div
            className="grid gap-3 sm:grid-cols-3 lg:max-w-2xl"
            role="group"
            aria-label={t("directory.filtersLabel")}
          >
            <FormField
              htmlFor="workflows-status-filter"
              label={t("directory.statusLabel")}
            >
              <Select
                value={activeFilter}
                onValueChange={(value) => {
                  if (isWorkflowActiveFilter(value)) {
                    setActiveFilter(value);
                    setPage(1);
                    setDeleteError(null);
                  }
                }}
              >
                <SelectTrigger
                  id="workflows-status-filter"
                  aria-label={t("directory.statusLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WORKFLOW_ACTIVE_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(WORKFLOW_ACTIVE_FILTER_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              htmlFor="workflows-sort-by"
              label={t("directory.sortByLabel")}
            >
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  if (isWorkflowSortBy(value)) {
                    setSortBy(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="workflows-sort-by"
                  aria-label={t("directory.sortByLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WORKFLOW_SORT_BY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(WORKFLOW_SORT_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              htmlFor="workflows-sort-order"
              label={t("directory.sortOrderLabel")}
            >
              <Select
                value={sortOrder}
                onValueChange={(value) => {
                  if (isWorkflowSortOrder(value)) {
                    setSortOrder(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="workflows-sort-order"
                  aria-label={t("directory.sortOrderLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">
                    {t("directory.order.ascending")}
                  </SelectItem>
                  <SelectItem value="desc">
                    {t("directory.order.descending")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>
        </CardContent>
      </Card>

      {deleteError ? (
        <Alert tone="danger">
          <AlertTitle>{t("delete.conflictTitle")}</AlertTitle>
          <AlertDescription>{deleteError}</AlertDescription>
        </Alert>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(workflow) => workflow.id}
        isLoading={workflowsQuery.isLoading}
        caption={t("directory.caption")}
        errorState={
          workflowsQuery.isError ? (
            <ErrorState
              title={t("directory.errorTitle")}
              description={
                workflowsQuery.error
                  ? resolveWorkflowError(workflowsQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void workflowsQuery.refetch()}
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
              disabled={workflowsQuery.isFetching}
            />
          ) : undefined
        }
      />

      {canManage ? (
        <WorkflowFormSheet
          open={formOpen}
          onOpenChange={handleFormOpenChange}
          workflow={editingWorkflow}
          onSaved={() => {
            setDeleteError(null);
            if (!editingWorkflow) {
              setPage(1);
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
          title={t("delete.title", { name: deleteTarget?.name ?? "" })}
          description={t("delete.description", {
            name: deleteTarget?.name ?? "",
          })}
          confirmLabel={t("delete.confirm")}
          cancelLabel={tCommon("cancel")}
          workingLabel={t("delete.working")}
          tone="danger"
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}
