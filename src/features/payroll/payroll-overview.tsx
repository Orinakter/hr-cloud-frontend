"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Banknote, Receipt, TrendingDown, Users, Wallet } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { StatCard } from "@/components/shared/stat-card";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { getPayrollSummary } from "@/lib/api/payroll";
import { queryKeys } from "@/lib/queries/keys";
import { formatCents, formatNumber } from "@/lib/utils/format";
import type { PayrollRunStatus } from "@/types/api";
import {
  PAYROLL_ALL_YEARS,
  PAYROLL_RUN_STATUS_BADGE,
  PAYROLL_RUN_STATUS_KEYS,
  PAYROLL_RUN_STATUS_VALUES,
  getPayrollYears,
  isPayrollYearFilter,
} from "./payroll-config";
import { resolvePayrollError } from "./payroll-errors";
import { PayrollAccessCard, PayrollFeatureCard } from "./payroll-states";

interface PayrollOverviewProps {
  currency: string;
}

export function PayrollOverview({ currency }: PayrollOverviewProps) {
  const t = useTranslations("payroll");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const yearOptions = useMemo(() => getPayrollYears(), []);
  const [yearFilter, setYearFilter] = useState(PAYROLL_ALL_YEARS);

  const year =
    yearFilter === PAYROLL_ALL_YEARS || !isPayrollYearFilter(yearFilter)
      ? undefined
      : Number(yearFilter);

  const summaryQuery = useQuery({
    queryKey: queryKeys.payroll.summary(year),
    queryFn: () => getPayrollSummary(year),
    retry: false,
    staleTime: 30_000,
  });

  if (summaryQuery.isError && isFeatureUnavailableError(summaryQuery.error)) {
    return <PayrollFeatureCard />;
  }

  if (summaryQuery.isError && isForbiddenError(summaryQuery.error)) {
    return <PayrollAccessCard />;
  }

  const summary = summaryQuery.data;
  const totals = summary?.totals;

  return (
    <section aria-labelledby="payroll-overview-title" className="flex flex-col gap-4">
      <div>
        <h2
          id="payroll-overview-title"
          className="font-display text-lg font-semibold tracking-tight text-foreground"
        >
          {t("overview.title")}
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {t("overview.description")}
        </p>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <div
            className="grid gap-3 sm:max-w-xs"
            role="group"
            aria-label={t("overview.filtersLabel")}
          >
            <FormField htmlFor="payroll-summary-year" label={t("overview.yearLabel")}>
              <Select
                value={yearFilter}
                onValueChange={(value) => {
                  if (isPayrollYearFilter(value)) {
                    setYearFilter(value);
                  }
                }}
              >
                <SelectTrigger id="payroll-summary-year" aria-label={t("overview.yearLabel")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={PAYROLL_ALL_YEARS}>{t("overview.yearAll")}</SelectItem>
                  {yearOptions.map((optionYear) => (
                    <SelectItem key={optionYear} value={String(optionYear)}>
                      {formatNumber(optionYear, locale, { useGrouping: false })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>
        </CardContent>
      </Card>

      {summaryQuery.isLoading ? (
        <div
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"
          role="status"
          aria-live="polite"
        >
          <span className="sr-only">{t("overview.loading")}</span>
          {Array.from({ length: 5 }, (_, index) => (
            <StatCard key={index} label={t("overview.cards.loadingLabel")} value="" isLoading />
          ))}
        </div>
      ) : summaryQuery.isError ? (
        <Card>
          <CardContent className="p-4">
            <ErrorState
              compact
              title={t("overview.errorTitle")}
              description={
                summaryQuery.error
                  ? resolvePayrollError(summaryQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void summaryQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          </CardContent>
        </Card>
      ) : summary && totals ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard
              label={t("overview.cards.gross")}
              value={formatCents(totals.grossCents, currency, locale)}
              hint={t("overview.currencyNote", { currency })}
              icon={Banknote}
              tone="primary"
            />
            <StatCard
              label={t("overview.cards.deductions")}
              value={formatCents(totals.deductionsCents, currency, locale)}
              hint={t("overview.totalsHint")}
              icon={TrendingDown}
              tone="warning"
            />
            <StatCard
              label={t("overview.cards.net")}
              value={formatCents(totals.netCents, currency, locale)}
              hint={t("overview.totalsHint")}
              icon={Wallet}
              tone="teal"
            />
            <StatCard
              label={t("overview.cards.runs")}
              value={formatNumber(totals.runs, locale)}
              hint={t("overview.totalsHint")}
              icon={Receipt}
              tone="navy"
            />
            <StatCard
              label={t("overview.cards.employees")}
              value={formatNumber(totals.employeeCount, locale)}
              hint={t("overview.totalsHint")}
              icon={Users}
              tone="info"
            />
          </div>

          {totals.runs === 0 ? (
            <Card>
              <EmptyState
                compact
                icon={Receipt}
                title={t("overview.emptyTitle")}
                description={t("overview.emptyDescription")}
              />
            </Card>
          ) : null}

          <Card>
            <CardContent className="flex flex-col gap-4 p-5">
              <div>
                <h3 className="font-display text-base font-semibold text-foreground">
                  {t("overview.byStatus.title")}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("overview.byStatus.description")}
                </p>
              </div>
              <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {PAYROLL_RUN_STATUS_VALUES.map((status: PayrollRunStatus) => (
                  <div
                    key={status}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-secondary/30 px-4 py-3"
                  >
                    <dt>
                      <Badge variant={PAYROLL_RUN_STATUS_BADGE[status]}>
                        {t(PAYROLL_RUN_STATUS_KEYS[status])}
                      </Badge>
                    </dt>
                    <dd className="font-display text-xl font-semibold tabular-nums text-foreground">
                      {formatNumber(summary.byStatus[status], locale)}
                    </dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        </>
      ) : (
        <Skeleton className="h-40 w-full rounded-xl" />
      )}
    </section>
  );
}
