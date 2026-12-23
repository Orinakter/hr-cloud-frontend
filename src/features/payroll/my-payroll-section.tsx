"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Banknote, Receipt, ShieldAlert, X } from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { Pagination } from "@/components/shared/pagination";
import {
  isApiError,
  isFeatureUnavailableError,
  isForbiddenError,
} from "@/lib/api/errors";
import { getMyPayslips, getMySalary } from "@/lib/api/payroll";
import { queryKeys } from "@/lib/queries/keys";
import {
  formatCents,
  formatDate,
  formatDateOnly,
  formatMonthShort,
  formatMonthYear,
  formatNumber,
} from "@/lib/utils/format";
import type { Payslip } from "@/types/api";
import {
  PAYROLL_ALL_MONTHS,
  PAYROLL_ALL_YEARS,
  PAYSLIP_STATUS_BADGE,
  PAYSLIP_STATUS_KEYS,
  getPayrollYears,
  isPayrollMonthFilter,
  isPayrollYearFilter,
} from "./payroll-config";
import { resolvePayrollError } from "./payroll-errors";
import { buildMyPayslipListQuery, hasMyPayslipFilters } from "./payroll-utils";
import { PayrollAccessCard, PayrollFeatureCard } from "./payroll-states";
import { PayslipDetailSheet } from "./runs/payslip-detail-sheet";

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

export function MyPayrollSection() {
  const t = useTranslations("payroll");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const years = useMemo(() => getPayrollYears(), []);
  const [yearFilter, setYearFilter] = useState(PAYROLL_ALL_YEARS);
  const [monthFilter, setMonthFilter] = useState(PAYROLL_ALL_MONTHS);
  const [page, setPage] = useState(1);
  const [selectedPayslip, setSelectedPayslip] = useState<Payslip | null>(null);

  const salaryQuery = useQuery({
    queryKey: queryKeys.payroll.mySalary,
    queryFn: getMySalary,
    retry: false,
    staleTime: 30_000,
  });

  const queryParams = useMemo(
    () =>
      buildMyPayslipListQuery({
        page,
        yearFilter,
        monthFilter,
      }),
    [monthFilter, page, yearFilter],
  );

  const payslipsQuery = useQuery({
    queryKey: queryKeys.payroll.myPayslips(queryParams),
    queryFn: () => getMyPayslips(queryParams),
    retry: false,
    staleTime: 30_000,
  });

  const hasFilters = hasMyPayslipFilters(yearFilter, monthFilter);

  function clearFilters() {
    setYearFilter(PAYROLL_ALL_YEARS);
    setMonthFilter(PAYROLL_ALL_MONTHS);
    setPage(1);
  }

  function renderSalary() {
    if (salaryQuery.isLoading) {
      return (
        <div className="grid gap-4 sm:grid-cols-2" role="status" aria-live="polite">
          <span className="sr-only">{t("my.salaryLoading")}</span>
          <Card>
            <CardContent className="space-y-3 p-5">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-8 w-40" />
              <Skeleton className="h-4 w-28" />
            </CardContent>
          </Card>
        </div>
      );
    }

    if (salaryQuery.isError) {
      if (isFeatureUnavailableError(salaryQuery.error)) {
        return <PayrollFeatureCard />;
      }
      if (isForbiddenError(salaryQuery.error)) {
        return <PayrollAccessCard />;
      }
      if (isApiError(salaryQuery.error) && salaryQuery.error.code === "EMPLOYEE_PROFILE_REQUIRED") {
        return (
          <Card>
            <EmptyState
              compact
              icon={ShieldAlert}
              title={t("my.salaryProfileTitle")}
              description={t("my.salaryProfileDescription")}
            />
          </Card>
        );
      }
      if (isApiError(salaryQuery.error) && salaryQuery.error.code === "SALARY_NOT_FOUND") {
        return (
          <Card>
            <EmptyState
              compact
              icon={Banknote}
              title={t("my.salaryEmptyTitle")}
              description={t("my.salaryEmptyDescription")}
            />
          </Card>
        );
      }
      return (
        <Card>
          <CardContent className="p-4">
            <ErrorState
              compact
              title={t("my.salaryErrorTitle")}
              description={resolvePayrollError(salaryQuery.error, t)}
              onRetry={() => void salaryQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          </CardContent>
        </Card>
      );
    }

    const salary = salaryQuery.data;
    if (!salary) {
      return null;
    }

    return (
      <Card>
        <CardContent className="flex flex-col gap-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-muted-foreground">
                {t("my.baseSalary")}
              </p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums tracking-tight text-foreground">
                {formatCents(salary.baseSalaryCents, salary.currency, locale)}
              </p>
            </div>
            <Badge variant={salary.isActive ? "success" : "muted"}>
              {salary.isActive ? t("status.active") : t("status.inactive")}
            </Badge>
          </div>
          <dl className="grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("my.effectiveFrom")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatDateOnly(salary.effectiveFrom, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("my.currency")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">{salary.currency}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("my.updated")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatDate(salary.updatedAt, locale, {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    );
  }

  const payslipRows = payslipsQuery.data?.data ?? [];
  const payslipMeta = payslipsQuery.data?.meta;

  const columns: DataTableColumn<Payslip>[] = [
    {
      id: "period",
      header: t("my.columns.period"),
      cell: (payslip) => (
        <span className="whitespace-nowrap text-sm font-semibold text-foreground">
          {formatMonthYear(payslip.payrollRun.year, payslip.payrollRun.month, locale)}
        </span>
      ),
    },
    {
      id: "gross",
      header: t("my.columns.gross"),
      cell: (payslip) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-foreground">
          {formatCents(payslip.grossSalaryCents, payslip.currency, locale)}
        </span>
      ),
    },
    {
      id: "deductions",
      header: t("my.columns.deductions"),
      hideOnMobile: true,
      cell: (payslip) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
          {formatCents(payslip.deductionsCents, payslip.currency, locale)}
        </span>
      ),
    },
    {
      id: "net",
      header: t("my.columns.net"),
      cell: (payslip) => (
        <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
          {formatCents(payslip.netSalaryCents, payslip.currency, locale)}
        </span>
      ),
    },
    {
      id: "status",
      header: t("my.columns.status"),
      cell: (payslip) => (
        <Badge variant={PAYSLIP_STATUS_BADGE[payslip.status]}>
          {t(PAYSLIP_STATUS_KEYS[payslip.status])}
        </Badge>
      ),
    },
    {
      id: "issued",
      header: t("my.columns.issued"),
      hideOnMobile: true,
      cell: (payslip) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDateOnly(payslip.issuedAt, locale)}
        </span>
      ),
    },
    {
      id: "paid",
      header: t("my.columns.paid"),
      hideOnMobile: true,
      cell: (payslip) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDateOnly(payslip.paidAt, locale)}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("my.columns.actions"),
      cell: (payslip) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setSelectedPayslip(payslip)}
          aria-label={t("my.viewPayslip", {
            period: formatMonthYear(payslip.payrollRun.year, payslip.payrollRun.month, locale),
          })}
        >
          {t("my.view")}
        </Button>
      ),
    },
  ];

  const payslipEmptyState = hasFilters ? (
    <EmptyState
      icon={Receipt}
      title={t("my.payslipsNoMatchesTitle")}
      description={t("my.payslipsNoMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("my.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={Receipt}
      title={t("my.payslipsEmptyTitle")}
      description={t("my.payslipsEmptyDescription")}
    />
  );

  const payslipErrorContent = () => {
    if (payslipsQuery.isError && isFeatureUnavailableError(payslipsQuery.error)) {
      return <PayrollFeatureCard />;
    }
    if (payslipsQuery.isError && isForbiddenError(payslipsQuery.error)) {
      return <PayrollAccessCard />;
    }
    return (
      <ErrorState
        title={t("my.payslipsErrorTitle")}
        description={
          payslipsQuery.error ? resolvePayrollError(payslipsQuery.error, t) : t("errors.generic")
        }
        onRetry={() => void payslipsQuery.refetch()}
        retryLabel={tCommon("retry")}
      />
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="my-salary-title" className="flex flex-col gap-4">
        <div>
          <h2
            id="my-salary-title"
            className="font-display text-lg font-semibold tracking-tight text-foreground"
          >
            {t("my.salaryTitle")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {t("my.salaryDescription")}
          </p>
        </div>
        {renderSalary()}
      </section>

      <section aria-labelledby="my-payslips-title" className="flex flex-col gap-4">
        <div>
          <h2
            id="my-payslips-title"
            className="font-display text-lg font-semibold tracking-tight text-foreground"
          >
            {t("my.payslipsTitle")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {t("my.payslipsDescription")}
          </p>
        </div>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div
                className="grid flex-1 gap-3 sm:grid-cols-2 lg:max-w-md"
                role="group"
                aria-label={t("my.filtersLabel")}
              >
                <FormField htmlFor="my-payslips-year" label={t("my.yearLabel")}>
                  <Select
                    value={yearFilter}
                    onValueChange={(value) => {
                      if (isPayrollYearFilter(value)) {
                        setYearFilter(value);
                        setPage(1);
                      }
                    }}
                  >
                    <SelectTrigger id="my-payslips-year" aria-label={t("my.yearLabel")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={PAYROLL_ALL_YEARS}>{t("my.yearAll")}</SelectItem>
                      {years.map((year) => (
                        <SelectItem key={year} value={String(year)}>
                          {formatNumber(year, locale, { useGrouping: false })}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField htmlFor="my-payslips-month" label={t("my.monthLabel")}>
                  <Select
                    value={monthFilter}
                    onValueChange={(value) => {
                      if (isPayrollMonthFilter(value)) {
                        setMonthFilter(value);
                        setPage(1);
                      }
                    }}
                  >
                    <SelectTrigger id="my-payslips-month" aria-label={t("my.monthLabel")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={PAYROLL_ALL_MONTHS}>{t("my.monthAll")}</SelectItem>
                      {MONTHS.map((month) => (
                        <SelectItem key={month} value={String(month)}>
                          {formatMonthShort(month, locale)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>
              {hasFilters ? (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  <X aria-hidden="true" />
                  {t("my.clearFilters")}
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <DataTable
          columns={columns}
          rows={payslipRows}
          getRowKey={(payslip) => payslip.id}
          isLoading={payslipsQuery.isLoading}
          caption={t("my.payslipsCaption")}
          errorState={payslipsQuery.isError ? payslipErrorContent() : undefined}
          emptyState={payslipEmptyState}
          footer={
            payslipMeta ? (
              <Pagination
                meta={payslipMeta}
                onPageChange={setPage}
                disabled={payslipsQuery.isFetching}
              />
            ) : undefined
          }
        />
      </section>

      <PayslipDetailSheet
        payslipId={selectedPayslip?.id ?? null}
        initialPayslip={selectedPayslip}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedPayslip(null);
          }
        }}
      />
    </div>
  );
}
