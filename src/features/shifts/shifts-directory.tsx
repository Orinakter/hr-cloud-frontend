"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Pencil, Plus, ShieldAlert, Trash2, X } from "lucide-react";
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
import { getWeekdayLabel } from "@/features/onboarding/onboarding-config";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import {
  deleteShift,
  getShifts,
  type ShiftListQuery,
} from "@/lib/api/shifts-holidays";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate, formatMinutes, formatNumber } from "@/lib/utils/format";
import type { Shift, SortOrder } from "@/types/api";
import {
  SHIFT_ACTIVE_FILTER_KEYS,
  SHIFT_ACTIVE_FILTER_VALUES,
  SHIFT_PAGE_SIZE,
  SHIFT_SORT_BY_VALUES,
  SHIFT_SORT_KEYS,
  isShiftActiveFilter,
  isShiftSortBy,
  type ShiftActiveFilter,
  type ShiftSortBy,
} from "./shift-config";
import { resolveShiftError } from "./shift-errors";
import { ShiftFormSheet } from "./shift-form-sheet";
import { normalizeWorkingDays } from "./shift-utils";

function ShiftsSkeleton({ label }: { label: string }) {
  const t = useTranslations("shifts");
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

function ShiftsAccessState() {
  const t = useTranslations("shifts");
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

function ShiftsFeatureState() {
  const t = useTranslations("shifts");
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

function ShiftsContent() {
  const t = useTranslations("shifts");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.SHIFT_MANAGE);

  const [searchInput, setSearchInput] = useState("");
  const [activeFilter, setActiveFilter] = useState<ShiftActiveFilter>("all");
  const [sortBy, setSortBy] = useState<ShiftSortBy>("name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<Shift | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Shift | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch = searchInput.trim() === "" ? "" : debouncedSearch.trim();
  const hasFilters = searchInput.trim().length > 0 || activeFilter !== "all";

  const queryParams = useMemo<ShiftListQuery>(
    () => ({
      page,
      limit: SHIFT_PAGE_SIZE,
      ...(committedSearch ? { search: committedSearch } : {}),
      ...(activeFilter === "all" ? {} : { isActive: activeFilter === "active" }),
      sortBy,
      sortOrder,
    }),
    [activeFilter, committedSearch, page, sortBy, sortOrder],
  );

  const shiftsQuery = useQuery({
    queryKey: queryKeys.shifts.list(queryParams),
    queryFn: () => getShifts(queryParams),
    retry: false,
    staleTime: 30_000,
  });

  const deleteMutation = useMutation({
    mutationFn: (shift: Shift) => deleteShift(shift.id),
    onSuccess: async () => {
      setDeleteError(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.shifts.all });
      toast.success(t("delete.deleted"));
      if (page > 1 && (shiftsQuery.data?.data.length ?? 0) <= 1) {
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
      const message = resolveShiftError(error, t);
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
    setEditingShift(null);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openEdit(shift: Shift) {
    setEditingShift(shift);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openDelete(shift: Shift) {
    setDeleteError(null);
    setDeleteTarget(shift);
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingShift(null);
    }
  }

  if (shiftsQuery.isError && isFeatureUnavailableError(shiftsQuery.error)) {
    return <ShiftsFeatureState />;
  }

  if (shiftsQuery.isError && isForbiddenError(shiftsQuery.error)) {
    return <ShiftsAccessState />;
  }

  const rows = shiftsQuery.data?.data ?? [];
  const meta = shiftsQuery.data?.meta;

  const columns: DataTableColumn<Shift>[] = [
    {
      id: "name",
      header: t("directory.columns.shift"),
      cell: (shift) => (
        <div className="min-w-0 max-w-xs">
          <p className="truncate text-sm font-semibold text-foreground">{shift.name}</p>
        </div>
      ),
    },
    {
      id: "schedule",
      header: t("directory.columns.schedule"),
      cell: (shift) => (
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="whitespace-nowrap text-sm font-semibold text-foreground tabular-nums">
            {shift.startTime} – {shift.endTime}
          </span>
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            {t("directory.breakSummary", {
              minutes: formatMinutes(shift.breakMinutes),
            })}{" "}
            ·{" "}
            {t("directory.graceSummary", {
              minutes: formatMinutes(shift.graceMinutes),
            })}
          </span>
        </div>
      ),
    },
    {
      id: "workingDays",
      header: t("directory.columns.workingDays"),
      hideOnMobile: true,
      cell: (shift) => (
        <div className="flex flex-wrap gap-1">
          {normalizeWorkingDays(shift.workingDays).map((day) => (
            <span
              key={day}
              title={getWeekdayLabel(day, locale, "long")}
              className="inline-flex h-6 min-w-8 items-center justify-center rounded-md border border-border bg-surface-secondary px-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              {getWeekdayLabel(day, locale)}
            </span>
          ))}
        </div>
      ),
    },
    {
      id: "employees",
      header: t("directory.columns.employees"),
      cell: (shift) => (
        <span className="text-sm font-semibold tabular-nums text-foreground">
          {formatNumber(shift.employeeCount, locale)}
        </span>
      ),
    },
    {
      id: "status",
      header: t("directory.columns.status"),
      cell: (shift) => (
        <Badge variant={shift.isActive ? "success" : "muted"}>
          {shift.isActive ? t("status.active") : t("status.inactive")}
        </Badge>
      ),
    },
    {
      id: "updated",
      header: t("directory.columns.updated"),
      hideOnMobile: true,
      cell: (shift) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(shift.updatedAt, locale, {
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
      cell: (shift) =>
        canManage ? (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => openEdit(shift)}
              aria-label={t("directory.rowActions.edit", { name: shift.name })}
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-danger-strong hover:bg-danger-subtle"
              onClick={() => openDelete(shift)}
              aria-label={t("directory.rowActions.delete", { name: shift.name })}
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
      icon={CalendarClock}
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
      icon={CalendarClock}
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
            <FormField htmlFor="shifts-status-filter" label={t("directory.statusLabel")}>
              <Select
                value={activeFilter}
                onValueChange={(value) => {
                  if (isShiftActiveFilter(value)) {
                    setActiveFilter(value);
                    setPage(1);
                    setDeleteError(null);
                  }
                }}
              >
                <SelectTrigger
                  id="shifts-status-filter"
                  aria-label={t("directory.statusLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SHIFT_ACTIVE_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(SHIFT_ACTIVE_FILTER_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="shifts-sort-by" label={t("directory.sortByLabel")}>
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  if (isShiftSortBy(value)) {
                    setSortBy(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger id="shifts-sort-by" aria-label={t("directory.sortByLabel")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SHIFT_SORT_BY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(SHIFT_SORT_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="shifts-sort-order" label={t("directory.sortOrderLabel")}>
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
                  id="shifts-sort-order"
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
        getRowKey={(shift) => shift.id}
        isLoading={shiftsQuery.isLoading}
        caption={t("directory.caption")}
        errorState={
          shiftsQuery.isError ? (
            <ErrorState
              title={t("directory.errorTitle")}
              description={
                shiftsQuery.error
                  ? resolveShiftError(shiftsQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void shiftsQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          ) : undefined
        }
        emptyState={emptyState}
        footer={
          meta ? (
            <Pagination meta={meta} onPageChange={setPage} disabled={shiftsQuery.isFetching} />
          ) : undefined
        }
      />

      {canManage ? (
        <ShiftFormSheet
          open={formOpen}
          onOpenChange={handleFormOpenChange}
          shift={editingShift}
          onSaved={() => {
            setDeleteError(null);
            if (!editingShift) {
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

export function ShiftsDirectory() {
  const t = useTranslations("shifts");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  if (!can(PERMISSIONS.SHIFT_READ)) {
    return <ShiftsAccessState />;
  }

  if (isLoading && !overview) {
    return <ShiftsSkeleton label={t("loading")} />;
  }

  if (overview && !hasFeature("attendance")) {
    return <ShiftsFeatureState />;
  }

  return <ShiftsContent />;
}
