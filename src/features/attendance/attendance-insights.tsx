"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarX2, Clock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CHART_COLORS } from "@/components/charts/chart-theme";
import { ChartFrame } from "@/components/charts/chart-frame";
import { TrendChart, type TrendDatum, type TrendSeries } from "@/components/charts/trend-chart";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import { getAttendanceAnalytics } from "@/lib/api/attendance";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import {
  formatDateOnly,
  formatNumber,
  formatRate,
} from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import {
  attendanceHeatLevel,
  buildAttendanceAnalyticsQuery,
  type AttendanceHeatLevel,
  type AttendanceSummaryFilters,
} from "./attendance-admin-utils";
import { resolveAttendanceError } from "./attendance-errors";

const HEATMAP_LEVEL_CLASSES: Record<AttendanceHeatLevel, string> = {
  0: "border-border bg-surface-secondary text-muted-foreground",
  1: "border-transparent bg-brand-teal/10 text-foreground",
  2: "border-transparent bg-brand-teal/25 text-foreground",
  3: "border-transparent bg-brand-teal/50 text-foreground",
  4: "border-transparent bg-brand-teal-strong text-white",
};

interface AttendanceInsightsProps {
  filters: AttendanceSummaryFilters;
}

export function AttendanceInsights({ filters }: AttendanceInsightsProps) {
  const t = useTranslations("attendance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();
  const { overview, hasFeature } = useSubscription();
  // Unknown plan features (403 on the subscription endpoint) are resolved by the backend.
  const featuresKnown = overview !== null;
  const featureAllowed = (feature: "advanced_analytics" | "attendance") =>
    !featuresKnown || hasFeature(feature);
  const allowed =
    can(PERMISSIONS.ANALYTICS_ADVANCED) &&
    featureAllowed("advanced_analytics") &&
    featureAllowed("attendance");

  const queryParams = useMemo(() => buildAttendanceAnalyticsQuery(filters), [filters]);
  const analyticsQuery = useQuery({
    queryKey: queryKeys.analytics.attendance(queryParams),
    queryFn: () => getAttendanceAnalytics(queryParams),
    enabled: allowed,
    retry: false,
    staleTime: 60_000,
  });

  function renderLocked() {
    return (
      <FeatureLockedCard
        title={t("insights.lockedTitle")}
        description={t("insights.lockedDescription")}
        actionLabel={t("insights.lockedAction")}
        actionHref="/settings/subscription"
      />
    );
  }

  function renderContent() {
    if (!allowed) {
      return renderLocked();
    }

    if (analyticsQuery.isLoading) {
      return (
        <div
          role="status"
          aria-label={t("insights.loading")}
          className="grid gap-4 xl:grid-cols-2"
        >
          <ChartFrame title={t("insights.trendTitle")}>
            <Skeleton className="h-[280px] w-full" />
          </ChartFrame>
          <ChartFrame title={t("insights.heatmapTitle")}>
            <Skeleton className="h-[280px] w-full" />
          </ChartFrame>
        </div>
      );
    }

    if (analyticsQuery.isError) {
      if (
        isFeatureUnavailableError(analyticsQuery.error) ||
        isForbiddenError(analyticsQuery.error)
      ) {
        return renderLocked();
      }
      return (
        <ChartFrame title={t("insights.title")}>
          <ErrorState
            compact
            title={t("insights.errorTitle")}
            description={resolveAttendanceError(analyticsQuery.error, t)}
            onRetry={() => void analyticsQuery.refetch()}
            retryLabel={tCommon("retry")}
          />
        </ChartFrame>
      );
    }

    const data = analyticsQuery.data;
    if (!data) {
      return null;
    }

    const fromLabel = formatDateOnly(data.from, locale);
    const toLabel = formatDateOnly(data.to, locale);

    const chartData: TrendDatum[] = data.byDay.map((point) => ({
      date: point.date,
      present: point.present,
      late: point.late,
      absent: point.absent,
      attendanceRate: point.attendanceRate,
    }));
    const series: TrendSeries[] = [
      {
        key: "present",
        label: t("insights.seriesPresent"),
        kind: "bar",
        color: CHART_COLORS.teal,
      },
      {
        key: "late",
        label: t("insights.seriesLate"),
        kind: "bar",
        color: CHART_COLORS.amber,
      },
      {
        key: "absent",
        label: t("insights.seriesAbsent"),
        kind: "bar",
        color: CHART_COLORS.violet,
      },
      {
        key: "attendanceRate",
        label: t("insights.seriesAttendanceRate"),
        kind: "line",
        color: CHART_COLORS.primary,
        axis: "right",
        formatValue: (value) => formatRate(value, locale),
      },
    ];
    const trendColumns = [
      t("insights.columnDate"),
      t("insights.columnPresent"),
      t("insights.columnLate"),
      t("insights.columnAbsent"),
      t("insights.columnAttendanceRate"),
    ];
    const trendRows = data.byDay.map((point) => [
      formatDateOnly(point.date, locale),
      formatNumber(point.present, locale),
      formatNumber(point.late, locale),
      formatNumber(point.absent, locale),
      formatRate(point.attendanceRate, locale),
    ]);

    const heatmapColumns = [
      t("insights.columnDate"),
      t("insights.columnAttendanceRate"),
      t("insights.columnPresent"),
      t("insights.columnLate"),
      t("insights.columnAbsent"),
    ];
    const heatmapRows = data.byDay.map((point) => [
      formatDateOnly(point.date, locale),
      formatRate(point.attendanceRate, locale),
      formatNumber(point.present, locale),
      formatNumber(point.late, locale),
      formatNumber(point.absent, locale),
    ]);

    const legend = (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span>{t("insights.heatmapLegendLess")}</span>
        <span aria-hidden="true" className="flex items-center gap-1">
          {([0, 1, 2, 3, 4] as const).map((level) => (
            <span
              key={level}
              className={cn("size-3 rounded-sm border", HEATMAP_LEVEL_CLASSES[level])}
            />
          ))}
        </span>
        <span>{t("insights.heatmapLegendMore")}</span>
      </div>
    );

    return (
      <div className="grid gap-4 xl:grid-cols-2">
        <TrendChart
          title={t("insights.trendTitle")}
          description={t("insights.trendDescription", {
            from: fromLabel,
            to: toLabel,
          })}
          data={chartData}
          xKey="date"
          series={series}
          locale={locale}
          summary={t("insights.trendSummary", {
            rate: formatRate(data.totals.attendanceRate, locale),
            present: formatNumber(data.totals.present, locale),
            late: formatNumber(data.totals.late, locale),
            absent: formatNumber(data.totals.absent, locale),
          })}
          columns={trendColumns}
          rows={trendRows}
          tableCaption={t("insights.trendTitle")}
          emptyTitle={t("insights.emptyTitle")}
          emptyDescription={t("insights.emptyDescription")}
          emptyIcon={Clock}
          formatXLabel={(value) =>
            formatDateOnly(value, locale, { month: "short", day: "numeric" })
          }
          formatXTooltipLabel={(value) => formatDateOnly(value, locale)}
          leftAxisFormatter={(value) =>
            formatNumber(value, locale, { maximumFractionDigits: 0 })
          }
          rightAxisDomain={[0, 100]}
          rightAxisFormatter={(value) => formatRate(value, locale, 0)}
        />

        <ChartFrame
          title={t("insights.heatmapTitle")}
          description={t("insights.heatmapDescription", {
            from: fromLabel,
            to: toLabel,
          })}
          legend={legend}
          summary={t("insights.heatmapSummary", {
            from: fromLabel,
            to: toLabel,
            rate: formatRate(data.totals.attendanceRate, locale),
          })}
          columns={heatmapColumns}
          rows={heatmapRows}
          tableCaption={t("insights.heatmapTitle")}
        >
          {data.byDay.length === 0 ? (
            <EmptyState
              compact
              icon={CalendarX2}
              title={t("insights.heatmapEmptyTitle")}
              description={t("insights.heatmapEmptyDescription")}
            />
          ) : (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1.5">
              {data.byDay.map((day) => {
                const level = attendanceHeatLevel(
                  day.attendanceRate,
                  day.scheduledRecords,
                );
                const dateLabel = formatDateOnly(day.date, locale);
                const rateLabel = formatRate(day.attendanceRate, locale);
                const cellLabel = t("insights.heatmapCellLabel", {
                  date: dateLabel,
                  rate: rateLabel,
                });
                return (
                  <li key={day.date}>
                    <div
                      role="img"
                      aria-label={cellLabel}
                      title={cellLabel}
                      className={cn(
                        "flex aspect-square min-h-9 items-center justify-center rounded-md border text-[11px] font-semibold tabular-nums transition-colors",
                        HEATMAP_LEVEL_CLASSES[level],
                      )}
                    >
                      {formatDateOnly(day.date, locale, { day: "numeric" })}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </ChartFrame>
      </div>
    );
  }

  return (
    <section aria-labelledby="attendance-insights-title" className="flex flex-col gap-4">
      <div>
        <h2
          id="attendance-insights-title"
          className="font-display text-lg font-semibold tracking-tight text-foreground"
        >
          {t("insights.title")}
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {t("insights.description")}
        </p>
      </div>
      {renderContent()}
    </section>
  );
}
