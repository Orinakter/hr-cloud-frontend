"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Receipt, X } from "lucide-react";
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
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import {
  isFeatureUnavailableError,
  isForbiddenError,
} from "@/lib/api/errors";
import { getPayrollRuns } from "@/lib/api/payroll";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import {
  formatCents,
  formatDate,
  formatMonthShort,
  formatMonthYear,
  formatNumber,
} from "@/lib/utils/format";
import type { PayrollRun, SortOrder } from "@/types/api";
import {
  PAYROLL_ALL_MONTHS,
  PAYROLL_ALL_YEARS,
  PAYROLL_RUN_STATUS_BADGE,
  PAYROLL_RUN_STATUS_KEYS,
  PAYROLL_RUN_STATUS_VALUES,
  getPayrollYears,
  isPayrollMonthFilter,
  isPayrollYearFilter,
} from "../payroll-config";
import { resolvePayrollError } from "../payroll-errors";
import {
  PAYROLL_RUN_SORT_BY_VALUES,
  PAYROLL_RUN_SORT_KEYS,
  isPayrollRunSortBy,
  isPayrollRunStatus,
  type PayrollRunSortBy,
  type PayrollRunStatusFilter,
} from "./payroll-runs-config";
import { PayrollRunCreateSheet } from "./payroll-run-create-sheet";
import {
  buildPayrollRunListQuery,
  hasPayrollRunFilters,
} from "./payroll-runs-utils";
import {
  PayrollRunsAccessState,
  PayrollRunsFeatureState,
  PayrollRunsSkeleton,
} from "./payroll-runs-states";
import { PayrollAnalyticsSection } from "./payroll-analytics-section";

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

export function PayrollRunsDirectory() {
  const t = useTranslations("payroll");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  const canRead = can(PERMISSIONS.PAYROLL_READ);
  const canManage = can(PERMISSIONS.PAYROLL_MANAGE);

  const [yearFilter, setYearFilter] = useState(PAYROLL_ALL_YEARS);
  const [monthFilter, setMonthFilter] = useState(PAYROLL_ALL_MONTHS);
  const [statusFilter, setStatusFilter] = useState<PayrollRunStatusFilter>("all");
  const [sortBy, setSortBy] = useState<PayrollRunSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);

  const years = useMemo(() => getPayrollYears(), []);
  const filters = useMemo(
    () => ({ yearFilter, monthFilter, statusFilter }),
    [statusFilter, monthFilter, yearFilter],
  );
  const hasFilters = hasPayrollRunFilters(filters);

  const queryParams = useMemo(
    () =>
      buildPayrollRunListQuery({
        page,
        yearFilter,
        monthFilter,
        statusFilter,
        sortBy,
        sortOrder,
      }),
    [monthFilter, page, sortBy, sortOrder, statusFilter, yearFilter],
  );

  const runsQuery = useQuery({
    queryKey: queryKeys.payroll.runs(queryParams),
    queryFn: () => getPayrollRuns(queryParams),
    enabled: canRead && !isLoading && (!overview || hasFeature("payroll")),
    retry: false,
    staleTime: 30_000,
  });

  if (!canRead) {
    return <PayrollRunsAccessState />;
  }

  if (isLoading && !overview) {
    return <PayrollRunsSkeleton />;
  }

  if (overview && !hasFeature("payroll")) {
    return <PayrollRunsFeatureState />;
  }

  if (runsQuery.isError && isFeatureUnavailableError(runsQuery.error)) {
    return <PayrollRunsFeatureState />;
  }

  if (runsQuery.isError && isForbiddenError(runsQuery.error)) {
    return <PayrollRunsAccessState />;
  }

  function clearFilters() {
    setYearFilter(PAYROLL_ALL_YEARS);
    setMonthFilter(PAYROLL_ALL_MONTHS);
    setStatusFilter("all");
    setPage(1);
  }

  const rows = runsQuery.data?.data ?? [];
  const meta = runsQuery.data?.meta;

  const columns: DataTableColumn<PayrollRun>[] = [
    {
      id: "period",
      header: t("runs.columns.period"),
      cell: (run) => {
        const period = formatMonthYear(run.year, run.month, locale);
        return (
          <Link
            href={`/payroll/runs/${encodeURIComponent(run.id)}`}
            className="whitespace-nowrap text-sm font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline"
          >
            {period}
          </Link>
        );
      },
    },
    {
      id: "status",
      header: t("runs.columns.status"),
      cell: (run) => (
        <Badge variant={PAYROLL_RUN_STATUS_BADGE[run.status]}>
          {t(PAYROLL_RUN_STATUS_KEYS[run.status])}
        </Badge>
      ),
    },
    {
      id: "employees",
      header: t("runs.columns.employees"),
      hideOnMobile: true,
      cell: (run) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-foreground">
          {formatNumber(run.employeeCount, locale)}
        </span>
      ),
    },
    {
      id: "payslips",
      header: t("runs.columns.payslips"),
      hideOnMobile: true,
      cell: (run) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-foreground">
          {formatNumber(run.payslipCount, locale)}
        </span>
      ),
    },
    {
      id: "gross",
      header: t("runs.columns.gross"),
      hideOnMobile: true,
      cell: (run) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-foreground">
          {formatCents(run.totalGrossCents, run.currency, locale)}
        </span>
      ),
    },
    {
      id: "deductions",
      header: t("runs.columns.deductions"),
      hideOnMobile: true,
      cell: (run) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
          {formatCents(run.totalDeductionsCents, run.currency, locale)}
        </span>
      ),
    },
    {
      id: "net",
      header: t("runs.columns.net"),
      cell: (run) => (
        <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
          {formatCents(run.totalNetCents, run.currency, locale)}
        </span>
      ),
    },
    {
      id: "created",
      header: t("runs.columns.created"),
      hideOnMobile: true,
      cell: (run) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(run.createdAt, locale)}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("runs.columns.actions"),
      cell: (run) => {
        const period = formatMonthYear(run.year, run.month, locale);
        return (
          <Button asChild variant="ghost" size="sm">
            <Link
              href={`/payroll/runs/${encodeURIComponent(run.id)}`}
              aria-label={t("runs.rowActions.view", { period })}
            >
              {t("runs.view")}
            </Link>
          </Button>
        );
      },
    },
  ];

  const emptyState = hasFilters ? (
    <EmptyState
      icon={Receipt}
      title={t("runs.noMatchesTitle")}
      description={t("runs.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("runs.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={Receipt}
      title={t("runs.emptyTitle")}
      description={t("runs.emptyDescription")}
      action={
        canManage ? (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus aria-hidden="true" />
            {t("runs.create")}
          </Button>
        ) : undefined
      }
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("runs.title")}
        description={t("runs.description")}
        actions={
          canManage ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden="true" />
              {t("runs.create")}
            </Button>
          ) : undefined
        }
      />

      <section aria-labelledby="payroll-runs-list-title" className="flex flex-col gap-4">
        <h2 id="payroll-runs-list-title" className="sr-only">
          {t("runs.listTitle")}
        </h2>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div
                className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:max-w-4xl"
                role="group"
                aria-label={t("runs.filtersLabel")}
              >
                <FormField htmlFor="payroll-runs-year" label={t("runs.yearLabel")}>
                  <Select
                    value={yearFilter}
                    onValueChange={(value) => {
                      if (isPayrollYearFilter(value)) {
                        setYearFilter(value);
                        setPage(1);
                      }
                    }}
                  >
                    <SelectTrigger id="payroll-runs-year" aria-label={t("runs.yearLabel")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={PAYROLL_ALL_YEARS}>{t("runs.yearAll")}</SelectItem>
                      {years.map((year) => (
                        <SelectItem key={year} value={String(year)}>
                          {formatNumber(year, locale, { useGrouping: false })}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField htmlFor="payroll-runs-month" label={t("runs.monthLabel")}>
                  <Select
                    value={monthFilter}
                    onValueChange={(value) => {
                      if (isPayrollMonthFilter(value)) {
                        setMonthFilter(value);
                        setPage(1);
                      }
                    }}
                  >
                    <SelectTrigger id="payroll-runs-month" aria-label={t("runs.monthLabel")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={PAYROLL_ALL_MONTHS}>{t("runs.monthAll")}</SelectItem>
                      {MONTHS.map((month) => (
                        <SelectItem key={month} value={String(month)}>
                          {formatMonthShort(month, locale)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField htmlFor="payroll-runs-status" label={t("runs.statusLabel")}>
                  <Select
                    value={statusFilter}
                    onValueChange={(value) => {
                      if (value === "all" || isPayrollRunStatus(value)) {
                        setStatusFilter(value);
                        setPage(1);
                      }
                    }}
                  >
                    <SelectTrigger id="payroll-runs-status" aria-label={t("runs.statusLabel")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t("runs.statusAll")}</SelectItem>
                      {PAYROLL_RUN_STATUS_VALUES.map((status) => (
                        <SelectItem key={status} value={status}>
                          {t(PAYROLL_RUN_STATUS_KEYS[status])}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField htmlFor="payroll-runs-sort-by" label={t("runs.sortByLabel")}>
                  <Select
                    value={sortBy}
                    onValueChange={(value) => {
                      if (isPayrollRunSortBy(value)) {
                        setSortBy(value);
                        setPage(1);
                      }
                    }}
                  >
                    <SelectTrigger id="payroll-runs-sort-by" aria-label={t("runs.sortByLabel")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYROLL_RUN_SORT_BY_VALUES.map((value) => (
                        <SelectItem key={value} value={value}>
                          {t(PAYROLL_RUN_SORT_KEYS[value])}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField htmlFor="payroll-runs-sort-order" label={t("runs.sortOrderLabel")}>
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
                      id="payroll-runs-sort-order"
                      aria-label={t("runs.sortOrderLabel")}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="asc">{t("runs.order.ascending")}</SelectItem>
                      <SelectItem value="desc">{t("runs.order.descending")}</SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>
              </div>
              {hasFilters ? (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  <X aria-hidden="true" />
                  {t("runs.clearFilters")}
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <DataTable
          columns={columns}
          rows={rows}
          getRowKey={(run) => run.id}
          isLoading={runsQuery.isLoading}
          caption={t("runs.caption")}
          errorState={
            runsQuery.isError ? (
              <ErrorState
                title={t("runs.errorTitle")}
                description={
                  runsQuery.error ? resolvePayrollError(runsQuery.error, t) : t("errors.generic")
                }
                onRetry={() => void runsQuery.refetch()}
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
                disabled={runsQuery.isFetching}
              />
            ) : undefined
          }
        />
      </section>

      <PayrollAnalyticsSection />

      {canManage ? (
        <PayrollRunCreateSheet
          open={createOpen}
          onOpenChange={setCreateOpen}
          onCreated={() => setPage(1)}
        />
      ) : null}
    </div>
  );
}
