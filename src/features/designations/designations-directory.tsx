"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Pencil, Plus, ShieldAlert, Trash2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import {
  deleteDesignation,
  getDesignations,
  type DesignationListQuery,
} from "@/lib/api/departments";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate, formatNumber } from "@/lib/utils/format";
import type { Designation, SortOrder } from "@/types/api";
import {
  DESIGNATION_PAGE_SIZE,
  DESIGNATION_SORT_BY_VALUES,
  DESIGNATION_SORT_KEYS,
  isDesignationSortBy,
  type DesignationSortBy,
} from "./designation-config";
import { resolveDesignationError } from "./designation-errors";
import { DesignationFormSheet } from "./designation-form-sheet";

function DesignationsSkeleton({ label }: { label: string }) {
  const t = useTranslations("designations");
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
          <div className="grid gap-3 sm:grid-cols-2">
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

function DesignationsAccessState() {
  const t = useTranslations("designations");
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

function DesignationsFeatureState() {
  const t = useTranslations("designations");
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

function DesignationsContent() {
  const t = useTranslations("designations");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.DESIGNATION_MANAGE);

  const [searchInput, setSearchInput] = useState("");
  const [sortBy, setSortBy] = useState<DesignationSortBy>("title");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingDesignation, setEditingDesignation] = useState<Designation | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Designation | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch = searchInput.trim() === "" ? "" : debouncedSearch.trim();
  const hasFilters = searchInput.trim().length > 0;

  const queryParams = useMemo<DesignationListQuery>(
    () => ({
      page,
      limit: DESIGNATION_PAGE_SIZE,
      ...(committedSearch ? { search: committedSearch } : {}),
      sortBy,
      sortOrder,
    }),
    [committedSearch, page, sortBy, sortOrder],
  );

  const designationsQuery = useQuery({
    queryKey: queryKeys.designations.list(queryParams),
    queryFn: () => getDesignations(queryParams),
    retry: false,
    staleTime: 30_000,
  });

  const deleteMutation = useMutation({
    mutationFn: (designation: Designation) => deleteDesignation(designation.id),
    onSuccess: async () => {
      setDeleteError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.designations.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.employees.all }),
      ]);
      toast.success(t("delete.deleted"));
      if (page > 1 && (designationsQuery.data?.data.length ?? 0) <= 1) {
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
      const message = resolveDesignationError(error, t);
      setDeleteError(message);
      toast.error(message);
      throw error;
    }
  }

  function clearFilters() {
    setSearchInput("");
    setPage(1);
    setDeleteError(null);
  }

  function openCreate() {
    setEditingDesignation(null);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openEdit(designation: Designation) {
    setEditingDesignation(designation);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openDelete(designation: Designation) {
    setDeleteError(null);
    setDeleteTarget(designation);
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingDesignation(null);
    }
  }

  if (designationsQuery.isError && isFeatureUnavailableError(designationsQuery.error)) {
    return <DesignationsFeatureState />;
  }

  if (designationsQuery.isError && isForbiddenError(designationsQuery.error)) {
    return <DesignationsAccessState />;
  }

  const rows = designationsQuery.data?.data ?? [];
  const meta = designationsQuery.data?.meta;

  const columns: DataTableColumn<Designation>[] = [
    {
      id: "title",
      header: t("directory.columns.designation"),
      cell: (designation) => (
        <div className="min-w-0 max-w-md">
          <p className="truncate text-sm font-semibold text-foreground">
            {designation.title}
          </p>
          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {designation.description || t("directory.noDescription")}
          </p>
        </div>
      ),
    },
    {
      id: "level",
      header: t("directory.columns.level"),
      hideOnMobile: true,
      cell: (designation) =>
        designation.level ? (
          <span className="inline-flex items-center rounded-full border border-border bg-surface-secondary px-2.5 py-0.5 text-xs font-medium text-foreground">
            {designation.level}
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">{t("directory.noLevel")}</span>
        ),
    },
    {
      id: "employees",
      header: t("directory.columns.employees"),
      cell: (designation) => (
        <span className="text-sm font-semibold tabular-nums text-foreground">
          {formatNumber(designation.employeeCount, locale)}
        </span>
      ),
    },
    {
      id: "updated",
      header: t("directory.columns.updated"),
      hideOnMobile: true,
      cell: (designation) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(designation.updatedAt, locale, {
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
      cell: (designation) =>
        canManage ? (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => openEdit(designation)}
              aria-label={t("directory.rowActions.edit", { name: designation.title })}
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-danger-strong hover:bg-danger-subtle"
              onClick={() => openDelete(designation)}
              aria-label={t("directory.rowActions.delete", { name: designation.title })}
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
      icon={BadgeCheck}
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
      icon={BadgeCheck}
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
            className="grid gap-3 sm:grid-cols-2 lg:max-w-xl"
            role="group"
            aria-label={t("directory.filtersLabel")}
          >
            <FormField htmlFor="designations-sort-by" label={t("directory.sortByLabel")}>
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  if (isDesignationSortBy(value)) {
                    setSortBy(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger id="designations-sort-by" aria-label={t("directory.sortByLabel")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DESIGNATION_SORT_BY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(DESIGNATION_SORT_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              htmlFor="designations-sort-order"
              label={t("directory.sortOrderLabel")}
            >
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
                  id="designations-sort-order"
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
        getRowKey={(designation) => designation.id}
        isLoading={designationsQuery.isLoading}
        caption={t("directory.caption")}
        errorState={
          designationsQuery.isError ? (
            <ErrorState
              title={t("directory.errorTitle")}
              description={
                designationsQuery.error
                  ? resolveDesignationError(designationsQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void designationsQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          ) : undefined
        }
        emptyState={emptyState}
        footer={
          meta ? (
            <Pagination meta={meta} onPageChange={setPage} disabled={designationsQuery.isFetching} />
          ) : undefined
        }
      />

      {canManage ? (
        <DesignationFormSheet
          open={formOpen}
          onOpenChange={handleFormOpenChange}
          designation={editingDesignation}
          onSaved={() => {
            setDeleteError(null);
            if (!editingDesignation) {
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
          title={t("delete.title", { name: deleteTarget?.title ?? "" })}
          description={t("delete.description", { name: deleteTarget?.title ?? "" })}
          confirmLabel={t("delete.confirm")}
          cancelLabel={tCommon("cancel")}
          workingLabel={t("delete.working")}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}

export function DesignationsDirectory() {
  const t = useTranslations("designations");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  if (!can(PERMISSIONS.DESIGNATION_READ)) {
    return <DesignationsAccessState />;
  }

  if (isLoading && !overview) {
    return <DesignationsSkeleton label={t("loading")} />;
  }

  if (overview && !hasFeature("core_hr")) {
    return <DesignationsFeatureState />;
  }

  return <DesignationsContent />;
}
