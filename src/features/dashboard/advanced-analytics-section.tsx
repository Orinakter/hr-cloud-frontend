"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CHART_COLORS } from "@/components/charts/chart-theme";
import { ChartFrame } from "@/components/charts/chart-frame";
import { TrendChart, type TrendDatum, type TrendSeries } from "@/components/charts/trend-chart";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { getErrorMessage, isFeatureUnavailableError } from "@/lib/api/errors";
import { getHeadcountGrowthAnalytics } from "@/lib/api/analytics";
import { getAttendanceAnalytics } from "@/lib/api/attendance";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDateOnly, formatNumber, formatRate } from "@/lib/utils/format";
import {
  formatReportingPeriod,
  MAX_ADVANCED_RANGE_DAYS,
  validateAdvancedRange,
  type AdvancedRangeError,
  type DateRange,
  defaultAdvancedRange,
} from "./dashboard-utils";
import { FeatureLockedCard } from "./feature-locked-card";

const RANGE_ERROR_KEYS: Record<AdvancedRangeError, string> = {
  invalid: "rangeInvalid",
  order: "rangeOrder",
  tooLong: "rangeTooLong",
};

export function AdvancedAnalyticsSection() {
  const t = useTranslations("dashboard.advanced");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();
  const { overview, hasFeature } = useSubscription();
  // Unknown plan features (403 on the subscription endpoint) are resolved by the backend.
  const featuresKnown = overview !== null;
  const featureAllowed = (feature: "advanced_analytics" | "attendance") =>
    !featuresKnown || hasFeature(feature);

  const allowed =
    can(PERMISSIONS.ANALYTICS_ADVANCED) && featureAllowed("advanced_analytics");
  const hasAttendanceFeature = featureAllowed("attendance");

  const initialRange = useMemo<DateRange>(() => defaultAdvancedRange(), []);
  const [appliedRange, setAppliedRange] = useState<DateRange>(initialRange);
  const [draftFrom, setDraftFrom] = useState(initialRange.from);
  const [draftTo, setDraftTo] = useState(initialRange.to);
  const [rangeError, setRangeError] = useState<AdvancedRangeError | null>(null);

  const headcountQuery = useQuery({
    queryKey: queryKeys.analytics.headcountGrowth(appliedRange),
    queryFn: () => getHeadcountGrowthAnalytics(appliedRange),
    enabled: allowed,
    staleTime: 60_000,
  });

  const attendanceQuery = useQuery({
    queryKey: queryKeys.analytics.attendance(appliedRange),
    queryFn: () => getAttendanceAnalytics(appliedRange),
    enabled: allowed && hasAttendanceFeature,
    staleTime: 60_000,
  });

  if (!allowed) {
    return (
      <FeatureLockedCard
        title={t("lockedTitle")}
        description={t("lockedDescription")}
        actionLabel={t("lockedAction")}
        actionHref="/settings/subscription"
      />
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = validateAdvancedRange(draftFrom, draftTo);
    setRangeError(error);
    if (error) {
      return;
    }
    setAppliedRange({ from: draftFrom, to: draftTo });
  }

  function renderLoading(title: string) {
    return (
      <ChartFrame title={title}>
        <div
          role="status"
          aria-label={t("loading")}
          className="flex h-[280px] w-full items-center justify-center"
        >
          <Skeleton className="h-full w-full" />
        </div>
      </ChartFrame>
    );
  }

  function renderHeadcountChart() {
    const title = t("headcountTitle");
    if (headcountQuery.isLoading) {
      return renderLoading(title);
    }
    if (headcountQuery.isError) {
      if (isFeatureUnavailableError(headcountQuery.error)) {
        return (
          <FeatureLockedCard
            title={t("headcountLockedTitle")}
            description={t("headcountLockedDescription")}
            actionLabel={t("upgradeAction")}
            actionHref="/settings/subscription"
          />
        );
      }
      return (
        <ChartFrame title={title}>
          <ErrorState
            compact
            title={t("errorTitle")}
            description={getErrorMessage(headcountQuery.error)}
            onRetry={() => void headcountQuery.refetch()}
            retryLabel={tCommon("retry")}
          />
        </ChartFrame>
      );
    }
    const data = headcountQuery.data;
    if (!data) {
      return (
        <ChartFrame title={title}>
          <EmptyState
            compact
            title={t("emptyHeadcountTitle")}
            description={t("emptyHeadcountDescription")}
          />
        </ChartFrame>
      );
    }

    const chartData: TrendDatum[] = data.series.map((point) => ({
      period: point.period,
      hires: point.hires,
      exits: point.exits,
      headcount: point.headcount,
    }));
    const series: TrendSeries[] = [
      {
        key: "hires",
        label: t("seriesHires"),
        kind: "bar",
        color: CHART_COLORS.teal,
      },
      {
        key: "exits",
        label: t("seriesExits"),
        kind: "bar",
        color: CHART_COLORS.amber,
      },
      {
        key: "headcount",
        label: t("seriesHeadcount"),
        kind: "line",
        color: CHART_COLORS.primary,
      },
    ];
    const columns = [
      t("columnPeriod"),
      t("columnHires"),
      t("columnExits"),
      t("columnHeadcount"),
    ];
    const rows = data.series.map((point) => [
      formatReportingPeriod(point.period, locale),
      formatNumber(point.hires, locale),
      formatNumber(point.exits, locale),
      formatNumber(point.headcount, locale),
    ]);

    return (
      <TrendChart
        title={title}
        description={t("headcountDescription", {
          from: formatDateOnly(data.from, locale),
          to: formatDateOnly(data.to, locale),
        })}
        data={chartData}
        xKey="period"
        series={series}
        locale={locale}
        summary={t("headcountSummary", {
          opening: formatNumber(data.openingHeadcount, locale),
          closing: formatNumber(data.closingHeadcount, locale),
          hires: formatNumber(data.totalHires, locale),
          exits: formatNumber(data.totalExits, locale),
        })}
        columns={columns}
        rows={rows}
        tableCaption={title}
        emptyTitle={t("emptyHeadcountTitle")}
        emptyDescription={t("emptyHeadcountDescription")}
        emptyIcon={Users}
        formatXLabel={(value) => formatReportingPeriod(value, locale)}
        formatXTooltipLabel={(value) => formatReportingPeriod(value, locale)}
        leftAxisFormatter={(value) =>
          formatNumber(value, locale, { maximumFractionDigits: 0 })
        }
      />
    );
  }

  function renderAttendanceChart() {
    const title = t("attendanceTitle");
    if (!hasAttendanceFeature) {
      return (
        <FeatureLockedCard
          title={t("attendanceLockedTitle")}
          description={t("attendanceLockedDescription")}
          actionLabel={t("upgradeAction")}
          actionHref="/settings/subscription"
        />
      );
    }
    if (attendanceQuery.isLoading) {
      return renderLoading(title);
    }
    if (attendanceQuery.isError) {
      if (isFeatureUnavailableError(attendanceQuery.error)) {
        return (
          <FeatureLockedCard
            title={t("attendanceLockedTitle")}
            description={t("attendanceLockedDescription")}
            actionLabel={t("upgradeAction")}
            actionHref="/settings/subscription"
          />
        );
      }
      return (
        <ChartFrame title={title}>
          <ErrorState
            compact
            title={t("errorTitle")}
            description={getErrorMessage(attendanceQuery.error)}
            onRetry={() => void attendanceQuery.refetch()}
            retryLabel={tCommon("retry")}
          />
        </ChartFrame>
      );
    }
    const data = attendanceQuery.data;
    if (!data) {
      return (
        <ChartFrame title={title}>
          <EmptyState
            compact
            title={t("emptyAttendanceTitle")}
            description={t("emptyAttendanceDescription")}
          />
        </ChartFrame>
      );
    }

    const chartData: TrendDatum[] = data.byDay.map((point) => ({
      date: point.date,
      present: point.present,
      late: point.late,
      attendanceRate: point.attendanceRate,
    }));
    const series: TrendSeries[] = [
      {
        key: "present",
        label: t("seriesPresent"),
        kind: "bar",
        color: CHART_COLORS.teal,
      },
      {
        key: "late",
        label: t("seriesLate"),
        kind: "bar",
        color: CHART_COLORS.amber,
      },
      {
        key: "attendanceRate",
        label: t("seriesAttendanceRate"),
        kind: "line",
        color: CHART_COLORS.primary,
        axis: "right",
        formatValue: (value) => formatRate(value, locale),
      },
    ];
    const columns = [
      t("columnDate"),
      t("columnPresent"),
      t("columnLate"),
      t("columnAttendanceRate"),
    ];
    const rows = data.byDay.map((point) => [
      formatDateOnly(point.date, locale),
      formatNumber(point.present, locale),
      formatNumber(point.late, locale),
      formatRate(point.attendanceRate, locale),
    ]);

    return (
      <TrendChart
        title={title}
        description={t("attendanceDescription", {
          from: formatDateOnly(data.from, locale),
          to: formatDateOnly(data.to, locale),
        })}
        data={chartData}
        xKey="date"
        series={series}
        locale={locale}
        summary={t("attendanceSummary", {
          rate: formatRate(data.totals.attendanceRate, locale),
          present: formatNumber(data.totals.present, locale),
          late: formatNumber(data.totals.late, locale),
        })}
        columns={columns}
        rows={rows}
        tableCaption={title}
        emptyTitle={t("emptyAttendanceTitle")}
        emptyDescription={t("emptyAttendanceDescription")}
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
    );
  }

  return (
    <section
      aria-labelledby="advanced-analytics-title"
      className="flex flex-col gap-4"
    >
      <div>
        <h2
          id="advanced-analytics-title"
          className="font-display text-lg font-semibold tracking-tight text-foreground"
        >
          {t("title")}
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {t("description")}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("rangeTitle")}</CardTitle>
          <CardDescription className="mt-1">
            {t("rangeDescription", { days: MAX_ADVANCED_RANGE_DAYS })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor="advanced-from">{t("fromLabel")}</Label>
                <Input
                  id="advanced-from"
                  name="from"
                  type="date"
                  value={draftFrom}
                  onChange={(event) => {
                    setDraftFrom(event.target.value);
                    setRangeError(null);
                  }}
                  aria-invalid={rangeError !== null}
                  aria-describedby={rangeError ? "advanced-range-error" : undefined}
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor="advanced-to">{t("toLabel")}</Label>
                <Input
                  id="advanced-to"
                  name="to"
                  type="date"
                  value={draftTo}
                  onChange={(event) => {
                    setDraftTo(event.target.value);
                    setRangeError(null);
                  }}
                  aria-invalid={rangeError !== null}
                  aria-describedby={rangeError ? "advanced-range-error" : undefined}
                />
              </div>
              <Button type="submit" className="sm:min-w-28">
                {t("apply")}
              </Button>
            </div>
            {rangeError ? (
              <Alert tone="danger" id="advanced-range-error">
                <div>
                  <AlertTitle>{t("errorTitle")}</AlertTitle>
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

      <div className="grid gap-4 xl:grid-cols-2">
        {renderHeadcountChart()}
        {renderAttendanceChart()}
      </div>
    </section>
  );
}
