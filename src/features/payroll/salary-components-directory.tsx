"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Layers, Pencil, Plus, Trash2, X } from "lucide-react";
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
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import {
  deleteSalaryComponent,
  getSalaryComponents,
} from "@/lib/api/payroll";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { formatDate } from "@/lib/utils/format";
import type { SalaryComponent, SortOrder } from "@/types/api";
import {
  PAYROLL_ACTIVE_FILTER_KEYS,
  PAYROLL_ACTIVE_FILTER_VALUES,
  SALARY_COMPONENT_SORT_BY_VALUES,
  SALARY_COMPONENT_SORT_KEYS,
  SALARY_COMPONENT_TYPE_FILTER_KEYS,
  SALARY_COMPONENT_TYPE_FILTER_VALUES,
  isPayrollActiveFilter,
  isSalaryComponentSortBy,
  isSalaryComponentTypeFilter,
  type PayrollActiveFilter,
  type SalaryComponentSortBy,
  type SalaryComponentTypeFilter,
} from "./payroll-config";
import { resolvePayrollError } from "./payroll-errors";
import {
  getSalaryComponentInvalidationKeys,
  buildSalaryComponentListQuery,
  formatSalaryComponentValue,
} from "./payroll-utils";
import { PayrollAccessCard, PayrollFeatureCard } from "./payroll-states";
import { SalaryComponentFormSheet } from "./salary-component-form-sheet";

interface SalaryComponentsDirectoryProps {
  currency: string;
}

export function SalaryComponentsDirectory({ currency }: SalaryComponentsDirectoryProps) {
  const t = useTranslations("payroll");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.PAYROLL_MANAGE);

  const [searchInput, setSearchInput] = useState("");
  const [typeFilter, setTypeFilter] = useState<SalaryComponentTypeFilter>("all");
  const [activeFilter, setActiveFilter] = useState<PayrollActiveFilter>("all");
  const [sortBy, setSortBy] = useState<SalaryComponentSortBy>("name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingComponent, setEditingComponent] = useState<SalaryComponent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SalaryComponent | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch = searchInput.trim() === "" ? "" : debouncedSearch.trim();
  const hasFilters =
    searchInput.trim().length > 0 || typeFilter !== "all" || activeFilter !== "all";

  const queryParams = useMemo(
    () =>
      buildSalaryComponentListQuery({
        page,
        search: committedSearch,
        typeFilter,
        activeFilter,
        sortBy,
        sortOrder,
      }),
    [activeFilter, committedSearch, page, sortBy, sortOrder, typeFilter],
  );

  const componentsQuery = useQuery({
    queryKey: queryKeys.payroll.components(queryParams),
    queryFn: () => getSalaryComponents(queryParams),
    retry: false,
    staleTime: 30_000,
  });

  const deleteMutation = useMutation({
    mutationFn: (component: SalaryComponent) => deleteSalaryComponent(component.id),
    onSuccess: async () => {
      setDeleteError(null);
      await Promise.all(
        getSalaryComponentInvalidationKeys().map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      toast.success(t("deleteComponent.deleted"));
      if (page > 1 && (componentsQuery.data?.data.length ?? 0) <= 1) {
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
      const message = resolvePayrollError(error, t);
      setDeleteError(message);
      toast.error(message);
      throw error;
    }
  }

  function clearFilters() {
    setSearchInput("");
    setTypeFilter("all");
    setActiveFilter("all");
    setPage(1);
    setDeleteError(null);
  }

  function openCreate() {
    setEditingComponent(null);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openEdit(component: SalaryComponent) {
    setEditingComponent(component);
    setDeleteError(null);
    setFormOpen(true);
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingComponent(null);
    }
  }

  if (componentsQuery.isError && isFeatureUnavailableError(componentsQuery.error)) {
    return <PayrollFeatureCard />;
  }

  if (componentsQuery.isError && isForbiddenError(componentsQuery.error)) {
    return <PayrollAccessCard />;
  }

  const rows = componentsQuery.data?.data ?? [];
  const meta = componentsQuery.data?.meta;

  const columns: DataTableColumn<SalaryComponent>[] = [
    {
      id: "name",
      header: t("components.columns.name"),
      cell: (component) => (
        <div className="min-w-0 max-w-xs">
          <p className="truncate text-sm font-semibold text-foreground">{component.name}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {component.calculationType === "FIXED"
              ? t("componentForm.calculationFixed")
              : t("componentForm.calculationPercentage")}
          </p>
        </div>
      ),
    },
    {
      id: "type",
      header: t("components.columns.type"),
      cell: (component) => (
        <Badge variant={component.type === "EARNING" ? "success" : "danger"}>
          {t(SALARY_COMPONENT_TYPE_FILTER_KEYS[component.type])}
        </Badge>
      ),
    },
    {
      id: "value",
      header: t("components.columns.value"),
      cell: (component) => (
        <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
          {formatSalaryComponentValue(component, currency, locale)}
        </span>
      ),
    },
    {
      id: "status",
      header: t("components.columns.status"),
      cell: (component) => (
        <Badge variant={component.isActive ? "success" : "muted"}>
          {component.isActive ? t("status.active") : t("status.inactive")}
        </Badge>
      ),
    },
    {
      id: "updated",
      header: t("components.columns.updated"),
      hideOnMobile: true,
      cell: (component) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(component.updatedAt, locale, {
            year: "numeric",
            month: "short",
            day: "numeric",
          })}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("components.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (component) =>
        canManage ? (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => openEdit(component)}
              aria-label={t("components.rowActions.edit", { name: component.name })}
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-danger-strong hover:bg-danger-subtle"
              onClick={() => {
                setDeleteError(null);
                setDeleteTarget(component);
              }}
              aria-label={t("components.rowActions.delete", { name: component.name })}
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
      icon={Layers}
      title={t("components.noMatchesTitle")}
      description={t("components.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("components.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={Layers}
      title={t("components.emptyTitle")}
      description={t("components.emptyDescription")}
      action={
        canManage ? (
          <Button onClick={openCreate}>
            <Plus aria-hidden="true" />
            {t("components.add")}
          </Button>
        ) : undefined
      }
    />
  );

  return (
    <section aria-labelledby="salary-components-title" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="salary-components-title"
            className="font-display text-lg font-semibold tracking-tight text-foreground"
          >
            {t("components.title")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {t("components.description")}
          </p>
        </div>
        {canManage ? (
          <Button onClick={openCreate}>
            <Plus aria-hidden="true" />
            {t("components.add")}
          </Button>
        ) : null}
      </div>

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
              placeholder={t("components.searchPlaceholder")}
              ariaLabel={t("components.searchLabel")}
            />
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X aria-hidden="true" />
                {t("components.clearFilters")}
              </Button>
            ) : null}
          </div>
          <div
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            role="group"
            aria-label={t("components.filtersLabel")}
          >
            <FormField htmlFor="salary-component-type-filter" label={t("components.typeLabel")}>
              <Select
                value={typeFilter}
                onValueChange={(value) => {
                  if (isSalaryComponentTypeFilter(value)) {
                    setTypeFilter(value);
                    setPage(1);
                    setDeleteError(null);
                  }
                }}
              >
                <SelectTrigger
                  id="salary-component-type-filter"
                  aria-label={t("components.typeLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SALARY_COMPONENT_TYPE_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(SALARY_COMPONENT_TYPE_FILTER_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="salary-component-status-filter" label={t("components.statusLabel")}>
              <Select
                value={activeFilter}
                onValueChange={(value) => {
                  if (isPayrollActiveFilter(value)) {
                    setActiveFilter(value);
                    setPage(1);
                    setDeleteError(null);
                  }
                }}
              >
                <SelectTrigger
                  id="salary-component-status-filter"
                  aria-label={t("components.statusLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYROLL_ACTIVE_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(PAYROLL_ACTIVE_FILTER_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="salary-component-sort-by" label={t("components.sortByLabel")}>
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  if (isSalaryComponentSortBy(value)) {
                    setSortBy(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="salary-component-sort-by"
                  aria-label={t("components.sortByLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SALARY_COMPONENT_SORT_BY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(SALARY_COMPONENT_SORT_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="salary-component-sort-order" label={t("components.sortOrderLabel")}>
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
                  id="salary-component-sort-order"
                  aria-label={t("components.sortOrderLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">{t("components.order.ascending")}</SelectItem>
                  <SelectItem value="desc">{t("components.order.descending")}</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>
        </CardContent>
      </Card>

      {deleteError ? (
        <Alert tone="danger">
          <AlertTitle>{t("deleteComponent.errorTitle")}</AlertTitle>
          <AlertDescription>{deleteError}</AlertDescription>
        </Alert>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(component) => component.id}
        isLoading={componentsQuery.isLoading}
        caption={t("components.caption")}
        errorState={
          componentsQuery.isError ? (
            <ErrorState
              title={t("components.errorTitle")}
              description={
                componentsQuery.error
                  ? resolvePayrollError(componentsQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void componentsQuery.refetch()}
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
              disabled={componentsQuery.isFetching}
            />
          ) : undefined
        }
      />

      {canManage ? (
        <SalaryComponentFormSheet
          open={formOpen}
          onOpenChange={handleFormOpenChange}
          component={editingComponent}
          onSaved={() => {
            setDeleteError(null);
            if (!editingComponent) {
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
          title={t("deleteComponent.title")}
          description={t("deleteComponent.description", {
            name: deleteTarget?.name ?? "",
          })}
          confirmLabel={t("deleteComponent.confirm")}
          cancelLabel={tCommon("cancel")}
          workingLabel={t("deleteComponent.working")}
          onConfirm={handleDelete}
        />
      ) : null}
    </section>
  );
}
