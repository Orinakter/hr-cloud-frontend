"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Pencil, Plus, ShieldAlert, Trash2, X } from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SearchInput } from "@/components/shared/search-input";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import {
  deleteLeaveType,
  getLeaveTypes,
  type LeaveTypeListQuery,
} from "@/lib/api/leave";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate, formatNumber } from "@/lib/utils/format";
import type { LeaveType, SortOrder } from "@/types/api";
import {
  LEAVE_TYPE_ACTIVE_FILTER_KEYS,
  LEAVE_TYPE_ACTIVE_FILTER_VALUES,
  LEAVE_TYPE_SORT_BY_VALUES,
  LEAVE_TYPE_SORT_KEYS,
  isLeaveTypeActiveFilter,
  isLeaveTypeSortBy,
  type LeaveTypeActiveFilter,
  type LeaveTypeSortBy,
} from "./leave-types-config";
import { resolveLeaveTypeError } from "./leave-types-errors";
import { LeaveTypeFormSheet } from "./leave-types-form-sheet";
import { buildLeaveTypeListQuery } from "./leave-types-utils";

function LeaveTypesSkeleton({ label }: { label: string }) {
  const t = useTranslations("leaveTypes");
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <PageHeader
        title={t("header.title")}
        description={t("header.description")}
        eyebrow={t("header.eyebrow")}
      />
      <Card>
        <CardContent className="space-y-3 p-4">
          <Skeleton className="h-10 w-full max-w-sm" />
          <div className="grid gap-3 sm:grid-cols-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </CardContent>
      </Card>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        <div className="space-y-3 p-4">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-3">
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="hidden h-4 w-24 sm:block" />
              <Skeleton className="h-4 w-12" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function LeaveTypesAccessState() {
  const t = useTranslations("leaveTypes");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("access.title")}
        description={t("access.description")}
      />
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
    </div>
  );
}

function LeaveTypesFeatureState() {
  const t = useTranslations("leaveTypes");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("header.title")}
        description={t("header.description")}
      />
      <FeatureLockedCard
        title={t("access.featureTitle")}
        description={t("access.featureDescription")}
        actionLabel={t("access.featureAction")}
        actionHref="/settings/subscription"
      />
    </div>
  );
}

function LeaveTypesContent() {
  const t = useTranslations("leaveTypes");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.LEAVE_TYPE_MANAGE);

  const [searchInput, setSearchInput] = useState("");
  const [activeFilter, setActiveFilter] = useState<LeaveTypeActiveFilter>("all");
  const [sortBy, setSortBy] = useState<LeaveTypeSortBy>("name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingLeaveType, setEditingLeaveType] = useState<LeaveType | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LeaveType | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch = searchInput.trim() === "" ? "" : debouncedSearch.trim();
  const hasFilters = searchInput.trim().length > 0 || activeFilter !== "all";

  const queryParams = useMemo<LeaveTypeListQuery>(
    () =>
      buildLeaveTypeListQuery({
        page,
        search: committedSearch,
        activeFilter,
        sortBy,
        sortOrder,
      }),
    [activeFilter, committedSearch, page, sortBy, sortOrder],
  );

  const leaveTypesQuery = useQuery({
    queryKey: queryKeys.leave.types(queryParams),
    queryFn: () => getLeaveTypes(queryParams),
    retry: false,
    staleTime: 30_000,
  });

  const deleteMutation = useMutation({
    mutationFn: (leaveType: LeaveType) => deleteLeaveType(leaveType.id),
    onSuccess: async () => {
      setDeleteError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.leave.typesAll }),
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard }),
      ]);
      toast.success(t("delete.deleted"));
      if (page > 1 && (leaveTypesQuery.data?.data.length ?? 0) <= 1) {
        setPage(page - 1);
      }
    },
  });

  async function handleDelete() {
    if (!deleteTarget) {
      return;
    }
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(deleteTarget);
    } catch (error) {
      const message = resolveLeaveTypeError(error, t);
      setDeleteError(message);
      toast.error(message);
      throw error;
    }
  }

  function clearFilters() {
    setSearchInput("");
    setActiveFilter("all");
    setPage(1);
    setDeleteError(null);
  }

  function openCreate() {
    setEditingLeaveType(null);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openEdit(leaveType: LeaveType) {
    setEditingLeaveType(leaveType);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openDelete(leaveType: LeaveType) {
    setDeleteError(null);
    setDeleteTarget(leaveType);
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingLeaveType(null);
    }
  }

  if (leaveTypesQuery.isError && isFeatureUnavailableError(leaveTypesQuery.error)) {
    return <LeaveTypesFeatureState />;
  }

  if (leaveTypesQuery.isError && isForbiddenError(leaveTypesQuery.error)) {
    return <LeaveTypesAccessState />;
  }

  const rows = leaveTypesQuery.data?.data ?? [];
  const meta = leaveTypesQuery.data?.meta;

  const columns: DataTableColumn<LeaveType>[] = [
    {
      id: "leaveType",
      header: t("directory.columns.leaveType"),
      cell: (leaveType) => (
        <div className="min-w-0 max-w-xs">
          <p className="truncate text-sm font-semibold text-foreground">{leaveType.name}</p>
          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {leaveType.description ?? t("directory.noDescription")}
          </p>
        </div>
      ),
    },
    {
      id: "code",
      header: t("directory.columns.code"),
      cell: (leaveType) => (
        <Badge variant="outline" className="font-semibold">
          {leaveType.code}
        </Badge>
      ),
    },
    {
      id: "defaultDays",
      header: t("directory.columns.defaultDays"),
      cell: (leaveType) => (
        <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
          {t("directory.daysValue", {
            days: formatNumber(leaveType.defaultAnnualDays, locale),
          })}
        </span>
      ),
    },
    {
      id: "policies",
      header: t("directory.columns.policies"),
      cell: (leaveType) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={leaveType.isPaid ? "success" : "muted"}>
            {leaveType.isPaid ? t("status.paid") : t("status.unpaid")}
          </Badge>
          <Badge variant={leaveType.requiresApproval ? "info" : "muted"}>
            {leaveType.requiresApproval ? t("status.approvalRequired") : t("status.noApproval")}
          </Badge>
        </div>
      ),
    },
    {
      id: "status",
      header: t("directory.columns.status"),
      cell: (leaveType) => (
        <Badge variant={leaveType.isActive ? "success" : "muted"}>
          {leaveType.isActive ? t("status.active") : t("status.inactive")}
        </Badge>
      ),
    },
    {
      id: "updated",
      header: t("directory.columns.updated"),
      hideOnMobile: true,
      cell: (leaveType) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(leaveType.updatedAt, locale, {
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
      cell: (leaveType) =>
        canManage ? (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => openEdit(leaveType)}
              aria-label={t("directory.rowActions.edit", { name: leaveType.name })}
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-danger-strong hover:bg-danger-subtle"
              onClick={() => openDelete(leaveType)}
              aria-label={t("directory.rowActions.delete", { name: leaveType.name })}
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
      icon={CalendarDays}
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
      icon={CalendarDays}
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
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("header.title")}
        description={t("header.description")}
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus aria-hidden="true" />
              {t("directory.add")}
            </Button>
          ) : undefined
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              value={searchInput}
              onChange={(value) => {
                setSearchInput(value);
                setPage(1);
                setDeleteError(null);
              }}
              placeholder={t("directory.searchPlaceholder")}
              ariaLabel={t("directory.searchLabel")}
            />
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X aria-hidden="true" />
                {t("directory.clearFilters")}
              </Button>
            ) : null}
          </div>
          <div
            className="grid gap-3 sm:grid-cols-3 lg:max-w-2xl"
            role="group"
            aria-label={t("directory.filtersLabel")}
          >
            <FormField htmlFor="leave-types-status-filter" label={t("directory.statusLabel")}>
              <Select
                value={activeFilter}
                onValueChange={(value) => {
                  if (isLeaveTypeActiveFilter(value)) {
                    setActiveFilter(value);
                    setPage(1);
                    setDeleteError(null);
                  }
                }}
              >
                <SelectTrigger
                  id="leave-types-status-filter"
                  aria-label={t("directory.statusLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LEAVE_TYPE_ACTIVE_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(LEAVE_TYPE_ACTIVE_FILTER_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="leave-types-sort-by" label={t("directory.sortByLabel")}>
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  if (isLeaveTypeSortBy(value)) {
                    setSortBy(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger id="leave-types-sort-by" aria-label={t("directory.sortByLabel")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LEAVE_TYPE_SORT_BY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(LEAVE_TYPE_SORT_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="leave-types-sort-order" label={t("directory.sortOrderLabel")}>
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
                  id="leave-types-sort-order"
                  aria-label={t("directory.sortOrderLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">{t("directory.order.ascending")}</SelectItem>
                  <SelectItem value="desc">{t("directory.order.descending")}</SelectItem>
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
        getRowKey={(leaveType) => leaveType.id}
        isLoading={leaveTypesQuery.isLoading}
        caption={t("directory.caption")}
        errorState={
          leaveTypesQuery.isError ? (
            <ErrorState
              title={t("directory.errorTitle")}
              description={
                leaveTypesQuery.error
                  ? resolveLeaveTypeError(leaveTypesQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void leaveTypesQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          ) : undefined
        }
        emptyState={emptyState}
        footer={
          meta ? (
            <Pagination meta={meta} onPageChange={setPage} disabled={leaveTypesQuery.isFetching} />
          ) : undefined
        }
      />

      {canManage ? (
        <LeaveTypeFormSheet
          open={formOpen}
          onOpenChange={handleFormOpenChange}
          leaveType={editingLeaveType}
          onSaved={() => {
            setDeleteError(null);
            if (!editingLeaveType) {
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
          description={t("delete.description", { name: deleteTarget?.name ?? "" })}
          confirmLabel={t("delete.confirm")}
          cancelLabel={tCommon("cancel")}
          workingLabel={t("delete.working")}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}

export function LeaveTypesDirectory() {
  const t = useTranslations("leaveTypes");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  if (!can(PERMISSIONS.LEAVE_TYPE_READ)) {
    return <LeaveTypesAccessState />;
  }

  if (isLoading && !overview) {
    return <LeaveTypesSkeleton label={t("loading")} />;
  }

  if (overview && !hasFeature("leave")) {
    return <LeaveTypesFeatureState />;
  }

  return <LeaveTypesContent />;
}
