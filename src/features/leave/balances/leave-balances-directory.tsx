"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, CalendarPlus, Pencil, Plus, ShieldAlert, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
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
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { getEmployees } from "@/lib/api/employees";
import { getLeaveBalances, getLeaveTypes } from "@/lib/api/leave";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate, formatNumber } from "@/lib/utils/format";
import type { LeaveBalance } from "@/types/api";
import { getLeaveBalanceYears } from "../leave-config";
import { LEAVE_EMPLOYEE_OPTIONS_QUERY, LEAVE_TYPE_OPTIONS_QUERY } from "../leave-utils";
import {
  LEAVE_BALANCE_ALL_YEARS,
  isLeaveBalanceYearFilter,
} from "./leave-balances-config";
import { resolveLeaveBalanceError } from "./leave-balances-errors";
import { InitializeBalancesSheet } from "./initialize-balances-sheet";
import { LeaveBalanceFormSheet } from "./leave-balance-form-sheet";
import {
  EMPTY_LEAVE_BALANCE_FILTERS,
  buildLeaveBalanceListQuery,
  hasLeaveBalanceFilters,
  type LeaveBalanceFilters,
} from "./leave-balances-utils";

const ALL_OPTION_VALUE = "__all__";

function LeaveBalancesSkeleton({ label }: { label: string }) {
  const t = useTranslations("leaveBalances");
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

function LeaveBalancesAccessState() {
  const t = useTranslations("leaveBalances");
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

function LeaveBalancesFeatureState() {
  const t = useTranslations("leaveBalances");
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

function LeaveBalancesContent() {
  const t = useTranslations("leaveBalances");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();

  const canReadEmployees = can(PERMISSIONS.EMPLOYEE_READ);
  const canReadLeaveTypes = can(PERMISSIONS.LEAVE_TYPE_READ);

  const [filters, setFilters] = useState<LeaveBalanceFilters>({
    ...EMPTY_LEAVE_BALANCE_FILTERS,
  });
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingBalance, setEditingBalance] = useState<LeaveBalance | null>(null);
  const [initializeOpen, setInitializeOpen] = useState(false);

  const yearOptions = useMemo(() => getLeaveBalanceYears(), []);

  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list(LEAVE_EMPLOYEE_OPTIONS_QUERY),
    queryFn: () => getEmployees({ ...LEAVE_EMPLOYEE_OPTIONS_QUERY }),
    enabled: canReadEmployees,
    retry: false,
    staleTime: 60_000,
  });

  const leaveTypesQuery = useQuery({
    queryKey: queryKeys.leave.types(LEAVE_TYPE_OPTIONS_QUERY),
    queryFn: () => getLeaveTypes({ ...LEAVE_TYPE_OPTIONS_QUERY }),
    enabled: canReadLeaveTypes,
    retry: false,
    staleTime: 60_000,
  });

  const queryParams = useMemo(
    () => buildLeaveBalanceListQuery(page, filters),
    [filters, page],
  );

  const balancesQuery = useQuery({
    queryKey: queryKeys.leave.balances(queryParams),
    queryFn: () => getLeaveBalances(queryParams),
    retry: false,
    staleTime: 30_000,
  });

  const employees = employeesQuery.data?.data ?? [];
  const leaveTypes = leaveTypesQuery.data?.data ?? [];
  const hasFilters = hasLeaveBalanceFilters(filters);

  function updateFilters(next: Partial<LeaveBalanceFilters>) {
    setFilters((previous) => ({ ...previous, ...next }));
    setPage(1);
  }

  function clearFilters() {
    setFilters({ ...EMPTY_LEAVE_BALANCE_FILTERS });
    setPage(1);
  }

  function openCreate() {
    setEditingBalance(null);
    setFormOpen(true);
  }

  function openEdit(balance: LeaveBalance) {
    setEditingBalance(balance);
    setFormOpen(true);
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingBalance(null);
    }
  }

  if (balancesQuery.isError && isFeatureUnavailableError(balancesQuery.error)) {
    return <LeaveBalancesFeatureState />;
  }

  if (balancesQuery.isError && isForbiddenError(balancesQuery.error)) {
    return <LeaveBalancesAccessState />;
  }

  const rows = balancesQuery.data?.data ?? [];
  const meta = balancesQuery.data?.meta;

  const columns: DataTableColumn<LeaveBalance>[] = [
    {
      id: "employee",
      header: t("directory.columns.employee"),
      cell: (balance) => (
        <div className="min-w-0 max-w-xs">
          <p className="truncate text-sm font-semibold text-foreground">
            {balance.employee.fullName}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {balance.employee.employeeCode}
          </p>
        </div>
      ),
    },
    {
      id: "leaveType",
      header: t("directory.columns.leaveType"),
      cell: (balance) => (
        <div className="min-w-0 max-w-xs">
          <p className="truncate text-sm font-medium text-foreground">
            {balance.leaveType.name}
          </p>
          <Badge variant="outline" className="mt-1 font-semibold">
            {balance.leaveType.code}
          </Badge>
        </div>
      ),
    },
    {
      id: "year",
      header: t("directory.columns.year"),
      cell: (balance) => (
        <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
          {formatNumber(balance.year, locale, { useGrouping: false })}
        </span>
      ),
    },
    {
      id: "allocated",
      header: t("directory.columns.allocated"),
      cell: (balance) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-foreground">
          {formatNumber(balance.allocatedDays, locale)}
        </span>
      ),
    },
    {
      id: "used",
      header: t("directory.columns.used"),
      cell: (balance) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
          {formatNumber(balance.usedDays, locale)}
        </span>
      ),
    },
    {
      id: "remaining",
      header: t("directory.columns.remaining"),
      cell: (balance) => (
        <Badge variant={balance.remainingDays <= 0 ? "danger" : "success"}>
          {t("directory.daysValue", {
            days: formatNumber(balance.remainingDays, locale),
          })}
        </Badge>
      ),
    },
    {
      id: "updated",
      header: t("directory.columns.updated"),
      hideOnMobile: true,
      cell: (balance) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(balance.updatedAt, locale, {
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
      cell: (balance) => (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => openEdit(balance)}
          aria-label={t("directory.rowActions.edit", {
            name: balance.employee.fullName,
          })}
        >
          <Pencil aria-hidden="true" />
        </Button>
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
        <Button onClick={openCreate}>
          <Plus aria-hidden="true" />
          {t("directory.add")}
        </Button>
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
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => setInitializeOpen(true)}>
              <CalendarPlus aria-hidden="true" />
              {t("directory.initialize")}
            </Button>
            <Button onClick={openCreate}>
              <Plus aria-hidden="true" />
              {t("directory.add")}
            </Button>
          </div>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
              role="group"
              aria-label={t("directory.filtersLabel")}
            >
              <FormField htmlFor="leave-balances-year-filter" label={t("directory.yearLabel")}>
                <Select
                  value={filters.yearFilter}
                  onValueChange={(value) => {
                    if (isLeaveBalanceYearFilter(value)) {
                      updateFilters({ yearFilter: value });
                    }
                  }}
                >
                  <SelectTrigger
                    id="leave-balances-year-filter"
                    aria-label={t("directory.yearLabel")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={LEAVE_BALANCE_ALL_YEARS}>
                      {t("directory.yearAll")}
                    </SelectItem>
                    {yearOptions.map((year) => (
                      <SelectItem key={year} value={String(year)}>
                        {formatNumber(year, locale, { useGrouping: false })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              {canReadEmployees ? (
                <FormField
                  htmlFor="leave-balances-employee-filter"
                  label={t("directory.employeeLabel")}
                >
                  <Select
                    value={filters.employeeId || ALL_OPTION_VALUE}
                    onValueChange={(value) =>
                      updateFilters({
                        employeeId: value === ALL_OPTION_VALUE ? "" : value,
                      })
                    }
                  >
                    <SelectTrigger
                      id="leave-balances-employee-filter"
                      aria-label={t("directory.employeeLabel")}
                    >
                      <SelectValue placeholder={t("directory.employeePlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_OPTION_VALUE}>
                        {t("directory.employeeAll")}
                      </SelectItem>
                      {employees.map((employee) => (
                        <SelectItem key={employee.id} value={employee.id}>
                          {t("form.employeeOption", {
                            name: employee.fullName,
                            code: employee.employeeCode,
                          })}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              ) : null}

              {canReadLeaveTypes ? (
                <FormField
                  htmlFor="leave-balances-type-filter"
                  label={t("directory.leaveTypeLabel")}
                >
                  <Select
                    value={filters.leaveTypeId || ALL_OPTION_VALUE}
                    onValueChange={(value) =>
                      updateFilters({
                        leaveTypeId: value === ALL_OPTION_VALUE ? "" : value,
                      })
                    }
                  >
                    <SelectTrigger
                      id="leave-balances-type-filter"
                      aria-label={t("directory.leaveTypeLabel")}
                    >
                      <SelectValue placeholder={t("directory.leaveTypePlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_OPTION_VALUE}>
                        {t("directory.leaveTypeAll")}
                      </SelectItem>
                      {leaveTypes.map((leaveType) => (
                        <SelectItem key={leaveType.id} value={leaveType.id}>
                          {leaveType.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              ) : null}
            </div>
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X aria-hidden="true" />
                {t("directory.clearFilters")}
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(balance) => balance.id}
        isLoading={balancesQuery.isLoading}
        caption={t("directory.caption")}
        errorState={
          balancesQuery.isError ? (
            <ErrorState
              title={t("directory.errorTitle")}
              description={
                balancesQuery.error
                  ? resolveLeaveBalanceError(balancesQuery.error, t, locale)
                  : t("errors.generic")
              }
              onRetry={() => void balancesQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          ) : undefined
        }
        emptyState={emptyState}
        footer={
          meta ? (
            <Pagination meta={meta} onPageChange={setPage} disabled={balancesQuery.isFetching} />
          ) : undefined
        }
      />

      <LeaveBalanceFormSheet
        open={formOpen}
        onOpenChange={handleFormOpenChange}
        balance={editingBalance}
        onSaved={() => {
          if (!editingBalance) {
            setPage(1);
          }
        }}
      />

      <InitializeBalancesSheet
        open={initializeOpen}
        onOpenChange={setInitializeOpen}
      />
    </div>
  );
}

export function LeaveBalancesDirectory() {
  const t = useTranslations("leaveBalances");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  if (!can(PERMISSIONS.LEAVE_BALANCE_MANAGE)) {
    return <LeaveBalancesAccessState />;
  }

  if (isLoading && !overview) {
    return <LeaveBalancesSkeleton label={t("loading")} />;
  }

  if (overview && !hasFeature("leave")) {
    return <LeaveBalancesFeatureState />;
  }

  return <LeaveBalancesContent />;
}
