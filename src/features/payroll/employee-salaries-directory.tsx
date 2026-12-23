"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus, UserRound, X } from "lucide-react";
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
import { Pagination } from "@/components/shared/pagination";
import { SearchInput } from "@/components/shared/search-input";
import { getDepartments } from "@/lib/api/departments";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { getSalaries } from "@/lib/api/payroll";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { formatCents, formatDate, formatDateOnly } from "@/lib/utils/format";
import type { EmployeeSalary, SortOrder } from "@/types/api";
import {
  EMPLOYEE_SALARY_SORT_BY_VALUES,
  EMPLOYEE_SALARY_SORT_KEYS,
  PAYROLL_ACTIVE_FILTER_KEYS,
  PAYROLL_ACTIVE_FILTER_VALUES,
  isEmployeeSalarySortBy,
  isPayrollActiveFilter,
  type EmployeeSalarySortBy,
  type PayrollActiveFilter,
} from "./payroll-config";
import { resolvePayrollError } from "./payroll-errors";
import {
  PAYROLL_DEPARTMENT_OPTIONS_QUERY,
  buildEmployeeSalaryListQuery,
} from "./payroll-utils";
import { PayrollAccessCard, PayrollFeatureCard } from "./payroll-states";
import { EmployeeSalaryFormSheet } from "./employee-salary-form-sheet";

const ALL_OPTION_VALUE = "__all__";

interface EmployeeSalariesDirectoryProps {
  currency: string;
}

export function EmployeeSalariesDirectory({ currency }: EmployeeSalariesDirectoryProps) {
  const t = useTranslations("payroll");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.PAYROLL_MANAGE);
  const canReadDepartments = can(PERMISSIONS.DEPARTMENT_READ);

  const [searchInput, setSearchInput] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [activeFilter, setActiveFilter] = useState<PayrollActiveFilter>("all");
  const [sortBy, setSortBy] = useState<EmployeeSalarySortBy>("effectiveFrom");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingSalary, setEditingSalary] = useState<EmployeeSalary | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch = searchInput.trim() === "" ? "" : debouncedSearch.trim();
  const hasFilters =
    searchInput.trim().length > 0 || departmentId !== "" || activeFilter !== "all";

  const departmentsQuery = useQuery({
    queryKey: queryKeys.departments.list(PAYROLL_DEPARTMENT_OPTIONS_QUERY),
    queryFn: () => getDepartments({ ...PAYROLL_DEPARTMENT_OPTIONS_QUERY }),
    enabled: canReadDepartments,
    retry: false,
    staleTime: 60_000,
  });

  const queryParams = useMemo(
    () =>
      buildEmployeeSalaryListQuery({
        page,
        search: committedSearch,
        departmentId,
        activeFilter,
        sortBy,
        sortOrder,
      }),
    [activeFilter, committedSearch, departmentId, page, sortBy, sortOrder],
  );

  const salariesQuery = useQuery({
    queryKey: queryKeys.payroll.salaries(queryParams),
    queryFn: () => getSalaries(queryParams),
    retry: false,
    staleTime: 30_000,
  });

  const departments = departmentsQuery.data?.data ?? [];

  function clearFilters() {
    setSearchInput("");
    setDepartmentId("");
    setActiveFilter("all");
    setPage(1);
  }

  function openCreate() {
    setEditingSalary(null);
    setFormOpen(true);
  }

  function openEdit(salary: EmployeeSalary) {
    setEditingSalary(salary);
    setFormOpen(true);
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingSalary(null);
    }
  }

  if (salariesQuery.isError && isFeatureUnavailableError(salariesQuery.error)) {
    return <PayrollFeatureCard />;
  }

  if (salariesQuery.isError && isForbiddenError(salariesQuery.error)) {
    return <PayrollAccessCard />;
  }

  const rows = salariesQuery.data?.data ?? [];
  const meta = salariesQuery.data?.meta;

  const columns: DataTableColumn<EmployeeSalary>[] = [
    {
      id: "employee",
      header: t("salaries.columns.employee"),
      cell: (salary) => (
        <div className="min-w-0 max-w-xs">
          <p className="truncate text-sm font-semibold text-foreground">
            {salary.employee.fullName}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{salary.employee.employeeCode}</p>
        </div>
      ),
    },
    {
      id: "department",
      header: t("salaries.columns.department"),
      hideOnMobile: true,
      cell: (salary) => (
        <span className="text-sm text-muted-foreground">
          {salary.employee.department?.name ?? t("salaries.noDepartment")}
        </span>
      ),
    },
    {
      id: "baseSalary",
      header: t("salaries.columns.baseSalary"),
      cell: (salary) => (
        <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
          {formatCents(salary.baseSalaryCents, salary.currency, locale)}
        </span>
      ),
    },
    {
      id: "effectiveFrom",
      header: t("salaries.columns.effectiveFrom"),
      cell: (salary) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDateOnly(salary.effectiveFrom, locale)}
        </span>
      ),
    },
    {
      id: "status",
      header: t("salaries.columns.status"),
      cell: (salary) => (
        <Badge variant={salary.isActive ? "success" : "muted"}>
          {salary.isActive ? t("status.active") : t("status.inactive")}
        </Badge>
      ),
    },
    {
      id: "updated",
      header: t("salaries.columns.updated"),
      hideOnMobile: true,
      cell: (salary) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(salary.updatedAt, locale, {
            year: "numeric",
            month: "short",
            day: "numeric",
          })}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("salaries.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (salary) =>
        canManage ? (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => openEdit(salary)}
            aria-label={t("salaries.rowActions.edit", {
              name: salary.employee.fullName,
            })}
          >
            <Pencil aria-hidden="true" />
          </Button>
        ) : (
          <span className="text-sm text-muted-foreground" aria-hidden="true">
            -
          </span>
        ),
    },
  ];

  const emptyState = hasFilters ? (
    <EmptyState
      icon={UserRound}
      title={t("salaries.noMatchesTitle")}
      description={t("salaries.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("salaries.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={UserRound}
      title={t("salaries.emptyTitle")}
      description={t("salaries.emptyDescription")}
      action={
        canManage ? (
          <Button onClick={openCreate}>
            <Plus aria-hidden="true" />
            {t("salaries.add")}
          </Button>
        ) : undefined
      }
    />
  );

  return (
    <section aria-labelledby="employee-salaries-title" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="employee-salaries-title"
            className="font-display text-lg font-semibold tracking-tight text-foreground"
          >
            {t("salaries.title")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {t("salaries.description")}
          </p>
        </div>
        {canManage ? (
          <Button onClick={openCreate}>
            <Plus aria-hidden="true" />
            {t("salaries.add")}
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
              }}
              placeholder={t("salaries.searchPlaceholder")}
              ariaLabel={t("salaries.searchLabel")}
            />
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X aria-hidden="true" />
                {t("salaries.clearFilters")}
              </Button>
            ) : null}
          </div>
          <div
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            role="group"
            aria-label={t("salaries.filtersLabel")}
          >
            {canReadDepartments ? (
              <FormField htmlFor="employee-salaries-department" label={t("salaries.departmentLabel")}>
                <Select
                  value={departmentId || ALL_OPTION_VALUE}
                  onValueChange={(value) => {
                    setDepartmentId(value === ALL_OPTION_VALUE ? "" : value);
                    setPage(1);
                  }}
                >
                  <SelectTrigger
                    id="employee-salaries-department"
                    aria-label={t("salaries.departmentLabel")}
                  >
                    <SelectValue placeholder={t("salaries.departmentPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_OPTION_VALUE}>
                      {t("salaries.departmentAll")}
                    </SelectItem>
                    {departments.map((department) => (
                      <SelectItem key={department.id} value={department.id}>
                        {department.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            ) : null}

            <FormField htmlFor="employee-salaries-status" label={t("salaries.statusLabel")}>
              <Select
                value={activeFilter}
                onValueChange={(value) => {
                  if (isPayrollActiveFilter(value)) {
                    setActiveFilter(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger id="employee-salaries-status" aria-label={t("salaries.statusLabel")}>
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

            <FormField htmlFor="employee-salaries-sort-by" label={t("salaries.sortByLabel")}>
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  if (isEmployeeSalarySortBy(value)) {
                    setSortBy(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="employee-salaries-sort-by"
                  aria-label={t("salaries.sortByLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EMPLOYEE_SALARY_SORT_BY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(EMPLOYEE_SALARY_SORT_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="employee-salaries-sort-order" label={t("salaries.sortOrderLabel")}>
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
                  id="employee-salaries-sort-order"
                  aria-label={t("salaries.sortOrderLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">{t("salaries.order.ascending")}</SelectItem>
                  <SelectItem value="desc">{t("salaries.order.descending")}</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(salary) => salary.id}
        isLoading={salariesQuery.isLoading}
        caption={t("salaries.caption")}
        errorState={
          salariesQuery.isError ? (
            <ErrorState
              title={t("salaries.errorTitle")}
              description={
                salariesQuery.error ? resolvePayrollError(salariesQuery.error, t) : t("errors.generic")
              }
              onRetry={() => void salariesQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          ) : undefined
        }
        emptyState={emptyState}
        footer={
          meta ? (
            <Pagination meta={meta} onPageChange={setPage} disabled={salariesQuery.isFetching} />
          ) : undefined
        }
      />

      {canManage ? (
        <EmployeeSalaryFormSheet
          open={formOpen}
          onOpenChange={handleFormOpenChange}
          salary={editingSalary}
          defaultCurrency={currency}
          onSaved={() => {
            if (!editingSalary) {
              setPage(1);
            }
          }}
        />
      ) : null}
    </section>
  );
}
