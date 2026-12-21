"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Pencil, Plus, ShieldAlert, Trash2, X } from "lucide-react";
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
  deleteDepartment,
  getDepartments,
  type DepartmentListQuery,
} from "@/lib/api/departments";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate, formatNumber } from "@/lib/utils/format";
import type { Department, SortOrder } from "@/types/api";
import {
  DEPARTMENT_PAGE_SIZE,
  DEPARTMENT_SORT_BY_VALUES,
  DEPARTMENT_SORT_KEYS,
  isDepartmentSortBy,
  type DepartmentSortBy,
} from "./department-config";
import { resolveDepartmentError } from "./department-errors";
import { DepartmentFormSheet } from "./department-form-sheet";

function DepartmentsSkeleton({ label }: { label: string }) {
  const t = useTranslations("departments");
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

function DepartmentsAccessState() {
  const t = useTranslations("departments");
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

function DepartmentsFeatureState() {
  const t = useTranslations("departments");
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

function DepartmentsContent() {
  const t = useTranslations("departments");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.DEPARTMENT_MANAGE);

  const [searchInput, setSearchInput] = useState("");
  const [sortBy, setSortBy] = useState<DepartmentSortBy>("name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Department | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch = searchInput.trim() === "" ? "" : debouncedSearch.trim();
  const hasFilters = searchInput.trim().length > 0;

  const queryParams = useMemo<DepartmentListQuery>(
    () => ({
      page,
      limit: DEPARTMENT_PAGE_SIZE,
      ...(committedSearch ? { search: committedSearch } : {}),
      sortBy,
      sortOrder,
    }),
    [committedSearch, page, sortBy, sortOrder],
  );

  const departmentsQuery = useQuery({
    queryKey: queryKeys.departments.list(queryParams),
    queryFn: () => getDepartments(queryParams),
    retry: false,
    staleTime: 30_000,
  });

  const deleteMutation = useMutation({
    mutationFn: (department: Department) => deleteDepartment(department.id),
    onSuccess: async () => {
      setDeleteError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.departments.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.employees.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard }),
      ]);
      toast.success(t("delete.deleted"));
      if (page > 1 && (departmentsQuery.data?.data.length ?? 0) <= 1) {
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
      const message = resolveDepartmentError(error, t);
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
    setEditingDepartment(null);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openEdit(department: Department) {
    setEditingDepartment(department);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openDelete(department: Department) {
    setDeleteError(null);
    setDeleteTarget(department);
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingDepartment(null);
    }
  }

  if (departmentsQuery.isError && isFeatureUnavailableError(departmentsQuery.error)) {
    return <DepartmentsFeatureState />;
  }

  if (departmentsQuery.isError && isForbiddenError(departmentsQuery.error)) {
    return <DepartmentsAccessState />;
  }

  const rows = departmentsQuery.data?.data ?? [];
  const meta = departmentsQuery.data?.meta;

  const columns: DataTableColumn<Department>[] = [
    {
      id: "name",
      header: t("directory.columns.department"),
      cell: (department) => (
        <div className="min-w-0 max-w-md">
          <p className="truncate text-sm font-semibold text-foreground">{department.name}</p>
          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {department.description || t("directory.noDescription")}
          </p>
        </div>
      ),
    },
    {
      id: "manager",
      header: t("directory.columns.manager"),
      hideOnMobile: true,
      cell: (department) =>
        department.manager ? (
          <div className="min-w-0">
            <p className="truncate text-sm text-foreground">
              {department.manager.firstName} {department.manager.lastName}
            </p>
            <p className="truncate text-xs text-muted-foreground tabular-nums">
              {department.manager.employeeCode}
            </p>
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">{t("directory.noManager")}</span>
        ),
    },
    {
      id: "employees",
      header: t("directory.columns.employees"),
      cell: (department) => (
        <span className="text-sm font-semibold tabular-nums text-foreground">
          {formatNumber(department.employeeCount, locale)}
        </span>
      ),
    },
    {
      id: "updated",
      header: t("directory.columns.updated"),
      hideOnMobile: true,
      cell: (department) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(department.updatedAt, locale, {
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
      cell: (department) =>
        canManage ? (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => openEdit(department)}
              aria-label={t("directory.rowActions.edit", { name: department.name })}
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-danger-strong hover:bg-danger-subtle"
              onClick={() => openDelete(department)}
              aria-label={t("directory.rowActions.delete", { name: department.name })}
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
      icon={Building2}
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
      icon={Building2}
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
            <FormField htmlFor="departments-sort-by" label={t("directory.sortByLabel")}>
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  if (isDepartmentSortBy(value)) {
                    setSortBy(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger id="departments-sort-by" aria-label={t("directory.sortByLabel")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DEPARTMENT_SORT_BY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(DEPARTMENT_SORT_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="departments-sort-order" label={t("directory.sortOrderLabel")}>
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
                  id="departments-sort-order"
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
        getRowKey={(department) => department.id}
        isLoading={departmentsQuery.isLoading}
        caption={t("directory.caption")}
        errorState={
          departmentsQuery.isError ? (
            <ErrorState
              title={t("directory.errorTitle")}
              description={
                departmentsQuery.error
                  ? resolveDepartmentError(departmentsQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void departmentsQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          ) : undefined
        }
        emptyState={emptyState}
        footer={
          meta ? (
            <Pagination meta={meta} onPageChange={setPage} disabled={departmentsQuery.isFetching} />
          ) : undefined
        }
      />

      {canManage ? (
        <DepartmentFormSheet
          open={formOpen}
          onOpenChange={handleFormOpenChange}
          department={editingDepartment}
          onSaved={() => {
            setDeleteError(null);
            if (!editingDepartment) {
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

export function DepartmentsDirectory() {
  const t = useTranslations("departments");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  if (!can(PERMISSIONS.DEPARTMENT_READ)) {
    return <DepartmentsAccessState />;
  }

  if (isLoading && !overview) {
    return <DepartmentsSkeleton label={t("loading")} />;
  }

  if (overview && !hasFeature("core_hr")) {
    return <DepartmentsFeatureState />;
  }

  return <DepartmentsContent />;
}
