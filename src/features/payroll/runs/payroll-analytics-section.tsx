"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Banknote, Coins, Receipt, TrendingDown, TrendingUp, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CHART_COLORS } from "@/components/charts/chart-theme";
import { ChartFrame } from "@/components/charts/chart-frame";
import { TrendChart, type TrendDatum, type TrendSeries } from "@/components/charts/trend-chart";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/shared/stat-card";
import { ErrorState } from "@/components/shared/error-state";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import {
  formatReportingPeriod,
  MAX_ADVANCED_RANGE_DAYS,
  validateAdvancedRange,
  type AdvancedRangeError,
  type DateRange,
} from "@/features/dashboard/dashboard-utils";
import { isFeatureUnavailableError } from "@/lib/api/errors";
import { getPayrollAnalytics } from "@/lib/api/analytics";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import {
  formatCents,
  formatCompactNumber,
  formatCurrency,
  formatDateOnly,
  formatNumber,
} from "@/lib/utils/format";
import { normalizeCurrency } from "../payroll-config";
import { resolvePayrollError } from "../payroll-errors";
import { defaultPayrollAnalyticsRange } from "./payroll-runs-utils";

const RANGE_ERROR_KEYS: Record<AdvancedRangeError, string> = {
  invalid: "analytics.rangeInvalid",
  order: "analytics.rangeOrder",
  tooLong: "analytics.rangeTooLong",
};

export function PayrollAnalyticsSection() {
  const t = useTranslations("payroll");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  const allowed =
    !isLoading &&
    can(PERMISSIONS.ANALYTICS_ADVANCED) &&
    (!overview || (hasFeature("advanced_analytics") && hasFeature("payroll")));

  const initialRange = useMemo<DateRange>(() => defaultPayrollAnalyticsRange(), []);
  const [appliedRange, setAppliedRange] = useState<DateRange>(initialRange);
  const [draftFrom, setDraftFrom] = useState(initialRange.from);
  const [draftTo, setDraftTo] = useState(initialRange.to);
  const [rangeError, setRangeError] = useState<AdvancedRangeError | null>(null);

  const analyticsQuery = useQuery({
    queryKey: queryKeys.analytics.payroll(appliedRange),
    queryFn: () => getPayrollAnalytics(appliedRange),
    enabled: allowed,
    retry: false,
    staleTime: 60_000,
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = validateAdvancedRange(draftFrom, draftTo);
    setRangeError(error);
    if (error) {
      return;
    }
    setAppliedRange({ from: draftFrom, to: draftTo });
  }

  if (!allowed) {
    return (
      <section aria-labelledby="payroll-analytics-title" className="flex flex-col gap-4">
        <SectionHeading />
        <FeatureLockedCard
          title={t("analytics.lockedTitle")}
          description={t("analytics.lockedDescription")}
          actionLabel={t("analytics.lockedAction")}
          actionHref="/settings/subscription"
        />
      </section>
    );
  }

  const data = analyticsQuery.data;
  const currency = normalizeCurrency(
    data?.series.find((point) => point.currency !== null)?.currency ?? null,
  );
  const hasRuns = (data?.totals.runs ?? 0) > 0;

  let content;
  if (analyticsQuery.isLoading) {
    content = (
      <ChartFrame title={t("analytics.chartTitle")}>
        <div
          role="status"
          aria-label={t("analytics.loading")}
          className="flex h-[280px] w-full items-center justify-center"
        >
          <Skeleton className="h-full w-full" />
        </div>
      </ChartFrame>
    );
  } else if (analyticsQuery.isError) {
    if (isFeatureUnavailableError(analyticsQuery.error)) {
      content = (
        <FeatureLockedCard
          title={t("analytics.lockedTitle")}
          description={t("analytics.lockedDescription")}
          actionLabel={t("analytics.lockedAction")}
          actionHref="/settings/subscription"
        />
      );
    } else {
      content = (
        <ChartFrame title={t("analytics.chartTitle")}>
          <ErrorState
            compact
            title={t("analytics.errorTitle")}
            description={resolvePayrollError(analyticsQuery.error, t)}
            onRetry={() => void analyticsQuery.refetch()}
            retryLabel={tCommon("retry")}
          />
        </ChartFrame>
      );
    }
  } else if (data) {
    const chartData: TrendDatum[] = hasRuns
      ? data.series.map((point) => ({
          period: point.period,
          gross: point.grossCents / 100,
          deductions: point.deductionsCents / 100,
          net: point.netCents / 100,
        }))
      : [];
    const series: TrendSeries[] = [
      {
        key: "gross",
        label: t("analytics.seriesGross"),
        kind: "bar",
        color: CHART_COLORS.teal,
        formatValue: (value) => formatCurrency(value, currency, locale),
      },
      {
        key: "deductions",
        label: t("analytics.seriesDeductions"),
        kind: "bar",
        color: CHART_COLORS.amber,
        formatValue: (value) => formatCurrency(value, currency, locale),
      },
      {
        key: "net",
        label: t("analytics.seriesNet"),
        kind: "line",
        color: CHART_COLORS.primary,
        formatValue: (value) => formatCurrency(value, currency, locale),
      },
    ];
    const columns = [
      t("analytics.columns.period"),
      t("analytics.columns.gross"),
      t("analytics.columns.deductions"),
      t("analytics.columns.net"),
      t("analytics.columns.employees"),
    ];
    const rows = data.series.map((point) => [
      formatReportingPeriod(point.period, locale),
      formatCents(point.grossCents, currency, locale),
      formatCents(point.deductionsCents, currency, locale),
      formatCents(point.netCents, currency, locale),
      formatNumber(point.employeeCount, locale),
    ]);
    content = (
      <TrendChart
        title={t("analytics.chartTitle")}
        description={t("analytics.chartDescription", {
          from: formatDateOnly(data.from, locale),
          to: formatDateOnly(data.to, locale),
        })}
        data={chartData}
        xKey="period"
        series={series}
        locale={locale}
        summary={t("analytics.summary", {
          gross: formatCents(data.totals.grossCents, currency, locale),
          deductions: formatCents(data.totals.deductionsCents, currency, locale),
          net: formatCents(data.totals.netCents, currency, locale),
          runs: formatNumber(data.totals.runs, locale),
          employees: formatNumber(data.totals.employeeCount, locale),
        })}
        columns={columns}
        rows={rows}
        tableCaption={t("analytics.chartTitle")}
        emptyTitle={t("analytics.emptyTitle")}
        emptyDescription={t("analytics.emptyDescription")}
        emptyIcon={Coins}
        formatXLabel={(value) => formatReportingPeriod(value, locale)}
        formatXTooltipLabel={(value) => formatReportingPeriod(value, locale)}
        leftAxisFormatter={(value) => formatCompactNumber(value, locale)}
      />
    );
  } else {
    content = null;
  }

  return (
    <section aria-labelledby="payroll-analytics-title" className="flex flex-col gap-4">
      <SectionHeading />

      <Card>
        <CardHeader>
          <CardTitle>{t("analytics.rangeTitle")}</CardTitle>
          <CardDescription className="mt-1">
            {t("analytics.rangeDescription", { days: MAX_ADVANCED_RANGE_DAYS })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor="payroll-analytics-from">{t("analytics.fromLabel")}</Label>
                <Input
                  id="payroll-analytics-from"
                  name="from"
                  type="date"
                  value={draftFrom}
                  onChange={(event) => {
                    setDraftFrom(event.target.value);
                    setRangeError(null);
                  }}
                  aria-invalid={rangeError !== null}
                  aria-describedby={rangeError ? "payroll-analytics-range-error" : undefined}
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor="payroll-analytics-to">{t("analytics.toLabel")}</Label>
                <Input
                  id="payroll-analytics-to"
                  name="to"
                  type="date"
                  value={draftTo}
                  onChange={(event) => {
                    setDraftTo(event.target.value);
                    setRangeError(null);
                  }}
                  aria-invalid={rangeError !== null}
                  aria-describedby={rangeError ? "payroll-analytics-range-error" : undefined}
                />
              </div>
              <Button type="submit" className="sm:min-w-28">
                {t("analytics.apply")}
              </Button>
            </div>
            {rangeError ? (
              <Alert tone="danger" id="payroll-analytics-range-error">
                <div>
                  <AlertTitle>{t("analytics.errorTitle")}</AlertTitle>
                  <AlertDescription>
                    {t(RANGE_ERROR_KEYS[rangeError], {
                      days: MAX_ADVANCED_RANGE_DAYS,
                    })}
                  </AlertDescription>
                </div>
              </Alert>
            ) : null}
          </form>
        </CardContent>
      </Card>

      {data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard
              label={t("analytics.cards.gross")}
              value={formatCents(data.totals.grossCents, currency, locale)}
              icon={Banknote}
              tone="primary"
            />
            <StatCard
              label={t("analytics.cards.deductions")}
              value={formatCents(data.totals.deductionsCents, currency, locale)}
              icon={TrendingDown}
              tone="warning"
            />
            <StatCard
              label={t("analytics.cards.net")}
              value={formatCents(data.totals.netCents, currency, locale)}
              icon={TrendingUp}
              tone="success"
            />
            <StatCard
              label={t("analytics.cards.runs")}
              value={formatNumber(data.totals.runs, locale)}
              icon={Receipt}
              tone="teal"
            />
            <StatCard
              label={t("analytics.cards.employees")}
              value={formatNumber(data.totals.employeeCount, locale)}
              icon={Users}
              tone="violet"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {t("analytics.currencyNote", { currency })}
          </p>
        </>
      ) : null}

      {content}
    </section>
  );
}

function SectionHeading() {
  const t = useTranslations("payroll");
  return (
    <div>
      <h2
        id="payroll-analytics-title"
        className="font-display text-lg font-semibold tracking-tight text-foreground"
      >
        {t("analytics.title")}
      </h2>
      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        {t("analytics.description")}
      </p>
    </div>
  );
}
