"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Banknote,
  Coins,
  Receipt,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AreaTrendChart } from "@/components/charts/area-trend-chart";
import { CHART_COLORS } from "@/components/charts/chart-theme";
import { StatCard } from "@/components/shared/stat-card";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import {
  formatReportingPeriod,
  type DateRange,
} from "@/features/dashboard/dashboard-utils";
import { normalizeCurrency } from "@/features/payroll/payroll-config";
import { getPayrollAnalytics } from "@/lib/api/analytics";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import {
  formatCents,
  formatCompactNumber,
  formatCurrency,
  formatDateOnly,
  formatNumber,
} from "@/lib/utils/format";
import { resolveAnalyticsError } from "./analytics-errors";
import {
  AnalyticsErrorCard,
  AnalyticsForbiddenCard,
  AnalyticsLoadingCard,
  AnalyticsSectionHeading,
} from "./analytics-section-states";

export function PayrollAnalyticsSection({ range }: { range: DateRange }) {
  const t = useTranslations("analytics");
  const locale = useLocale();
  const { overview, hasFeature, isLoading: subscriptionLoading } =
    useSubscription();

  const moduleAllowed = overview === null || hasFeature("payroll");
  const query = useQuery({
    queryKey: queryKeys.analytics.payroll(range),
    queryFn: () => getPayrollAnalytics(range),
    enabled: moduleAllowed && !(subscriptionLoading && !overview),
    retry: false,
    staleTime: 60_000,
  });

  let content;

  if (!moduleAllowed) {
    content = (
      <FeatureLockedCard
        title={t("payroll.lockedTitle")}
        description={t("payroll.lockedDescription")}
        actionLabel={t("lockedAction")}
        actionHref="/settings/subscription"
      />
    );
  } else if (query.isLoading) {
    content = <AnalyticsLoadingCard loadingLabel={t("loading")} />;
  } else if (query.isError) {
    if (isFeatureUnavailableError(query.error)) {
      content = (
        <FeatureLockedCard
          title={t("payroll.lockedTitle")}
          description={t("payroll.lockedDescription")}
          actionLabel={t("lockedAction")}
          actionHref="/settings/subscription"
        />
      );
    } else if (isForbiddenError(query.error)) {
      content = <AnalyticsForbiddenCard />;
    } else {
      content = (
        <AnalyticsErrorCard
          description={resolveAnalyticsError(query.error, t)}
          onRetry={() => void query.refetch()}
        />
      );
    }
  } else if (query.data) {
    const data = query.data;
    const currency = normalizeCurrency(
      data.series.find((point) => point.currency !== null)?.currency ?? null,
    );
    const hasRuns = data.totals.runs > 0;
    const from = formatDateOnly(data.from, locale);
    const to = formatDateOnly(data.to, locale);
    const chartData = hasRuns
      ? data.series.map((point) => ({
          period: point.period,
          gross: point.grossCents / 100,
          deductions: point.deductionsCents / 100,
          net: point.netCents / 100,
        }))
      : [];
    const series = [
      {
        key: "gross",
        label: t("payroll.series.gross"),
        color: CHART_COLORS.teal,
        formatValue: (value: number) => formatCurrency(value, currency, locale),
      },
      {
        key: "deductions",
        label: t("payroll.series.deductions"),
        color: CHART_COLORS.amber,
        formatValue: (value: number) => formatCurrency(value, currency, locale),
      },
      {
        key: "net",
        label: t("payroll.series.net"),
        color: CHART_COLORS.primary,
        formatValue: (value: number) => formatCurrency(value, currency, locale),
      },
    ];
    const columns = [
      t("payroll.columns.period"),
      t("payroll.columns.gross"),
      t("payroll.columns.deductions"),
      t("payroll.columns.net"),
      t("payroll.columns.employees"),
    ];
    const rows = data.series.map((point) => [
      formatReportingPeriod(point.period, locale),
      formatCents(point.grossCents, currency, locale),
      formatCents(point.deductionsCents, currency, locale),
      formatCents(point.netCents, currency, locale),
      formatNumber(point.employeeCount, locale),
    ]);

    content = (
      <>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard
            label={t("payroll.cards.gross")}
            value={formatCents(data.totals.grossCents, currency, locale)}
            icon={Banknote}
            tone="primary"
          />
          <StatCard
            label={t("payroll.cards.deductions")}
            value={formatCents(data.totals.deductionsCents, currency, locale)}
            icon={TrendingDown}
            tone="warning"
          />
          <StatCard
            label={t("payroll.cards.net")}
            value={formatCents(data.totals.netCents, currency, locale)}
            icon={TrendingUp}
            tone="success"
          />
          <StatCard
            label={t("payroll.cards.runs")}
            value={formatNumber(data.totals.runs, locale)}
            icon={Receipt}
            tone="teal"
          />
          <StatCard
            label={t("payroll.cards.employees")}
            value={formatNumber(data.totals.employeeCount, locale)}
            icon={Users}
            tone="violet"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          {t("payroll.currencyNote", { currency })}
        </p>
        <AreaTrendChart
          title={t("payroll.chartTitle")}
          description={t("payroll.chartDescription", { from, to })}
          data={chartData}
          xKey="period"
          series={series}
          locale={locale}
          summary={t("payroll.summary", {
            gross: formatCents(data.totals.grossCents, currency, locale),
            deductions: formatCents(
              data.totals.deductionsCents,
              currency,
              locale,
            ),
            net: formatCents(data.totals.netCents, currency, locale),
            runs: formatNumber(data.totals.runs, locale),
            employees: formatNumber(data.totals.employeeCount, locale),
          })}
          columns={columns}
          rows={rows}
          tableCaption={t("payroll.chartTitle")}
          emptyTitle={t("payroll.emptyTitle")}
          emptyDescription={t("payroll.emptyDescription", { from, to })}
          emptyIcon={Coins}
          formatXLabel={(value) => formatReportingPeriod(value, locale)}
          formatXTooltipLabel={(value) => formatReportingPeriod(value, locale)}
          leftAxisFormatter={(value) => formatCompactNumber(value, locale)}
        />
      </>
    );
  } else {
    content = null;
  }

  return (
    <section
      aria-labelledby="analytics-payroll-title"
      className="flex flex-col gap-4"
    >
      <AnalyticsSectionHeading
        id="analytics-payroll-title"
        title={t("payroll.title")}
        description={t("payroll.description")}
      />
      {content}
    </section>
  );
}
