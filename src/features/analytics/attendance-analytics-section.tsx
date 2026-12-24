"use client";

import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  Clock,
  UserRoundCheck,
  UserRoundX,
  Users,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CHART_COLORS } from "@/components/charts/chart-theme";
import { HeatmapChart } from "@/components/charts/heatmap-chart";
import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import {
  LineTrendChart,
  type LineTrendDatum,
  type LineTrendSeries,
} from "@/components/charts/line-trend-chart";
import { StatCard } from "@/components/shared/stat-card";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import type { DateRange } from "@/features/dashboard/dashboard-utils";
import { getAttendanceAnalytics } from "@/lib/api/attendance";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import {
  formatDateOnly,
  formatNumber,
  formatRate,
} from "@/lib/utils/format";
import { resolveAnalyticsError } from "./analytics-errors";
import {
  AnalyticsEmptyCard,
  AnalyticsErrorCard,
  AnalyticsForbiddenCard,
  AnalyticsLoadingCard,
  AnalyticsSectionHeading,
} from "./analytics-section-states";
import { buildAttendanceHeatmap } from "./analytics-utils";

export function AttendanceAnalyticsSection({ range }: { range: DateRange }) {
  const t = useTranslations("analytics");
  const locale = useLocale();
  const { overview, hasFeature, isLoading: subscriptionLoading } =
    useSubscription();

  const moduleAllowed =
    overview === null || hasFeature("attendance");
  const query = useQuery({
    queryKey: queryKeys.analytics.attendance(range),
    queryFn: () => getAttendanceAnalytics(range),
    enabled: moduleAllowed && !(subscriptionLoading && !overview),
    retry: false,
    staleTime: 60_000,
  });

  let content;

  if (!moduleAllowed) {
    content = (
      <FeatureLockedCard
        title={t("attendance.lockedTitle")}
        description={t("attendance.lockedDescription")}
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
          title={t("attendance.lockedTitle")}
          description={t("attendance.lockedDescription")}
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
    const from = formatDateOnly(data.from, locale);
    const to = formatDateOnly(data.to, locale);
    const empty =
      data.totals.records === 0 &&
      data.byDay.length === 0 &&
      data.byDepartment.length === 0;

    if (empty) {
      content = (
        <AnalyticsEmptyCard
          icon={CalendarDays}
          title={t("attendance.emptyTitle")}
          description={t("attendance.emptyDescription", { from, to })}
        />
      );
    } else {
      const lineData: LineTrendDatum[] = data.byDay.map((point) => ({
        date: point.date,
        attendanceRate: point.attendanceRate,
        punctualityRate: point.punctualityRate,
      }));
      const lineSeries: LineTrendSeries[] = [
        {
          key: "attendanceRate",
          label: t("attendance.series.attendanceRate"),
          color: CHART_COLORS.primary,
          formatValue: (value) => formatRate(value, locale),
        },
        {
          key: "punctualityRate",
          label: t("attendance.series.punctualityRate"),
          color: CHART_COLORS.teal,
          formatValue: (value) => formatRate(value, locale),
        },
      ];
      const lineColumns = [
        t("attendance.columns.date"),
        t("attendance.columns.attendanceRate"),
        t("attendance.columns.punctualityRate"),
        t("attendance.columns.present"),
        t("attendance.columns.late"),
        t("attendance.columns.absent"),
      ];
      const lineRows = data.byDay.map((point) => [
        formatDateOnly(point.date, locale),
        formatRate(point.attendanceRate, locale),
        formatRate(point.punctualityRate, locale),
        formatNumber(point.present, locale),
        formatNumber(point.late, locale),
        formatNumber(point.absent, locale),
      ]);

      const heatmap = buildAttendanceHeatmap(data.byDay, locale);

      const departmentData = data.byDepartment.map((department) => ({
        department: department.departmentName,
        attendanceRate: department.attendanceRate,
      }));
      const departmentRates = data.byDepartment.map(
        (department) => department.attendanceRate,
      );
      const lowestRate =
        departmentRates.length > 0 ? Math.min(...departmentRates) : null;
      const highestRate =
        departmentRates.length > 0 ? Math.max(...departmentRates) : null;

      content = (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={t("attendance.cards.rate")}
              value={formatRate(data.totals.attendanceRate, locale)}
              icon={CalendarDays}
              tone="primary"
            />
            <StatCard
              label={t("attendance.cards.present")}
              value={formatNumber(data.totals.present, locale)}
              icon={UserRoundCheck}
              tone="success"
            />
            <StatCard
              label={t("attendance.cards.late")}
              value={formatNumber(data.totals.late, locale)}
              icon={Clock}
              tone="warning"
            />
            <StatCard
              label={t("attendance.cards.absent")}
              value={formatNumber(data.totals.absent, locale)}
              icon={UserRoundX}
              tone="danger"
            />
          </div>

          <LineTrendChart
            title={t("attendance.lineTitle")}
            description={t("attendance.lineDescription", { from, to })}
            data={lineData}
            xKey="date"
            series={lineSeries}
            locale={locale}
            summary={t("attendance.lineSummary", {
              rate: formatRate(data.totals.attendanceRate, locale),
              punctuality: formatRate(data.totals.punctualityRate, locale),
              days: formatNumber(data.byDay.length, locale),
            })}
            columns={lineColumns}
            rows={lineRows}
            tableCaption={t("attendance.lineTitle")}
            emptyTitle={t("attendance.lineEmptyTitle")}
            emptyDescription={t("attendance.lineEmptyDescription")}
            emptyIcon={CalendarDays}
            formatXLabel={(value) =>
              formatDateOnly(value, locale, { month: "short", day: "numeric" })
            }
            formatXTooltipLabel={(value) => formatDateOnly(value, locale)}
            leftAxisDomain={[0, 100]}
            leftAxisFormatter={(value) => formatRate(value, locale, 0)}
          />

          <div className="grid gap-4 xl:grid-cols-2">
            <HeatmapChart
              title={t("attendance.heatmapTitle")}
              description={t("attendance.heatmapDescription", { from, to })}
              rows={heatmap.rows}
              columns={heatmap.columns}
              cells={heatmap.cells}
              minValue={0}
              maxValue={100}
              formatValue={(value) => formatRate(value, locale)}
              legendLowLabel={t("attendance.heatmapLow")}
              legendHighLabel={t("attendance.heatmapHigh")}
              emptyTitle={t("attendance.heatmapEmptyTitle")}
              emptyDescription={t("attendance.heatmapEmptyDescription")}
              emptyIcon={CalendarDays}
              summary={t("attendance.heatmapSummary", {
                from,
                to,
                rate: formatRate(data.totals.attendanceRate, locale),
                records: formatNumber(data.totals.records, locale),
              })}
              tableColumns={[
                t("attendance.columns.date"),
                t("attendance.columns.attendanceRate"),
              ]}
              tableRows={heatmap.tableRows}
              tableCaption={t("attendance.heatmapTitle")}
            />

            <HorizontalBarChart
              title={t("attendance.departmentTitle")}
              description={t("attendance.departmentDescription", { from, to })}
              data={departmentData}
              categoryKey="department"
              series={[
                {
                  key: "attendanceRate",
                  label: t("attendance.series.department"),
                  formatValue: (value) => formatRate(value, locale),
                },
              ]}
              locale={locale}
              emptyTitle={t("attendance.departmentEmptyTitle")}
              emptyDescription={t("attendance.departmentEmptyDescription")}
              emptyIcon={Users}
              summary={t("attendance.departmentSummary", {
                lowest: formatRate(lowestRate, locale),
                highest: formatRate(highestRate, locale),
              })}
              columns={[
                t("attendance.columns.department"),
                t("attendance.columns.attendanceRate"),
                t("attendance.columns.present"),
                t("attendance.columns.late"),
                t("attendance.columns.absent"),
              ]}
              rows={data.byDepartment.map((department) => [
                department.departmentName,
                formatRate(department.attendanceRate, locale),
                formatNumber(department.present, locale),
                formatNumber(department.late, locale),
                formatNumber(department.absent, locale),
              ])}
              tableCaption={t("attendance.departmentTitle")}
              valueAxisFormatter={(value) => formatRate(value, locale, 0)}
            />
          </div>
        </>
      );
    }
  } else {
    content = null;
  }

  return (
    <section
      aria-labelledby="analytics-attendance-title"
      className="flex flex-col gap-4"
    >
      <AnalyticsSectionHeading
        id="analytics-attendance-title"
        title={t("attendance.title")}
        description={t("attendance.description")}
      />
      {content}
    </section>
  );
}
