"use client";

import { useQuery } from "@tanstack/react-query";
import { UserMinus, UserPlus, UserRoundCheck, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CHART_COLORS } from "@/components/charts/chart-theme";
import {
  TrendChart,
  type TrendDatum,
  type TrendSeries,
} from "@/components/charts/trend-chart";
import { StatCard } from "@/components/shared/stat-card";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import {
  formatReportingPeriod,
  type DateRange,
} from "@/features/dashboard/dashboard-utils";
import { getHeadcountGrowthAnalytics } from "@/lib/api/analytics";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDateOnly, formatNumber } from "@/lib/utils/format";
import { resolveAnalyticsError } from "./analytics-errors";
import {
  AnalyticsErrorCard,
  AnalyticsForbiddenCard,
  AnalyticsLoadingCard,
  AnalyticsSectionHeading,
} from "./analytics-section-states";

export function HeadcountAnalyticsSection({ range }: { range: DateRange }) {
  const t = useTranslations("analytics");
  const locale = useLocale();
  const { overview, isLoading: subscriptionLoading } = useSubscription();

  const query = useQuery({
    queryKey: queryKeys.analytics.headcountGrowth(range),
    queryFn: () => getHeadcountGrowthAnalytics(range),
    enabled: !(subscriptionLoading && !overview),
    retry: false,
    staleTime: 60_000,
  });

  let content;

  if (query.isLoading) {
    content = <AnalyticsLoadingCard loadingLabel={t("loading")} />;
  } else if (query.isError) {
    if (isFeatureUnavailableError(query.error)) {
      content = (
        <FeatureLockedCard
          title={t("headcount.lockedTitle")}
          description={t("headcount.lockedDescription")}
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
    const chartData: TrendDatum[] = data.series.map((point) => ({
      period: point.period,
      hires: point.hires,
      exits: point.exits,
      headcount: point.headcount,
    }));
    const series: TrendSeries[] = [
      {
        key: "hires",
        label: t("headcount.series.hires"),
        kind: "bar",
        color: CHART_COLORS.teal,
      },
      {
        key: "exits",
        label: t("headcount.series.exits"),
        kind: "bar",
        color: CHART_COLORS.amber,
      },
      {
        key: "headcount",
        label: t("headcount.series.headcount"),
        kind: "line",
        color: CHART_COLORS.primary,
      },
    ];
    const columns = [
      t("headcount.columns.period"),
      t("headcount.columns.hires"),
      t("headcount.columns.exits"),
      t("headcount.columns.headcount"),
    ];
    const rows = data.series.map((point) => [
      formatReportingPeriod(point.period, locale),
      formatNumber(point.hires, locale),
      formatNumber(point.exits, locale),
      formatNumber(point.headcount, locale),
    ]);

    content = (
      <>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={t("headcount.cards.opening")}
            value={formatNumber(data.openingHeadcount, locale)}
            icon={Users}
            tone="navy"
          />
          <StatCard
            label={t("headcount.cards.closing")}
            value={formatNumber(data.closingHeadcount, locale)}
            icon={UserRoundCheck}
            tone="primary"
          />
          <StatCard
            label={t("headcount.cards.hires")}
            value={formatNumber(data.totalHires, locale)}
            icon={UserPlus}
            tone="success"
          />
          <StatCard
            label={t("headcount.cards.exits")}
            value={formatNumber(data.totalExits, locale)}
            icon={UserMinus}
            tone="warning"
          />
        </div>
        <TrendChart
          title={t("headcount.title")}
          description={t("headcount.chartDescription", {
            from: formatDateOnly(data.from, locale),
            to: formatDateOnly(data.to, locale),
          })}
          data={chartData}
          xKey="period"
          series={series}
          locale={locale}
          summary={t("headcount.summary", {
            opening: formatNumber(data.openingHeadcount, locale),
            closing: formatNumber(data.closingHeadcount, locale),
            hires: formatNumber(data.totalHires, locale),
            exits: formatNumber(data.totalExits, locale),
          })}
          columns={columns}
          rows={rows}
          tableCaption={t("headcount.title")}
          emptyTitle={t("headcount.emptyTitle")}
          emptyDescription={t("headcount.emptyDescription")}
          emptyIcon={Users}
          formatXLabel={(value) => formatReportingPeriod(value, locale)}
          formatXTooltipLabel={(value) => formatReportingPeriod(value, locale)}
          leftAxisFormatter={(value) =>
            formatNumber(value, locale, { maximumFractionDigits: 0 })
          }
        />
      </>
    );
  } else {
    content = null;
  }

  return (
    <section
      aria-labelledby="analytics-headcount-title"
      className="flex flex-col gap-4"
    >
      <AnalyticsSectionHeading
        id="analytics-headcount-title"
        title={t("headcount.title")}
        description={t("headcount.description")}
      />
      {content}
    </section>
  );
}
