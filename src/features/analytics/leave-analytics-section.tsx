"use client";

import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  CalendarRange,
  Clock,
  UserRoundCheck,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CategoryDonutChart } from "@/components/charts/category-donut-chart";
import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import { StatCard } from "@/components/shared/stat-card";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import type { DateRange } from "@/features/dashboard/dashboard-utils";
import { getAdvancedLeaveAnalytics } from "@/lib/api/analytics";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import {
  formatDateOnly,
  formatNumber,
} from "@/lib/utils/format";
import { resolveAnalyticsError } from "./analytics-errors";
import {
  AnalyticsEmptyCard,
  AnalyticsErrorCard,
  AnalyticsForbiddenCard,
  AnalyticsLoadingCard,
  AnalyticsSectionHeading,
} from "./analytics-section-states";
import { sumNumbers } from "./analytics-utils";

export function LeaveAnalyticsSection({ range }: { range: DateRange }) {
  const t = useTranslations("analytics");
  const locale = useLocale();
  const { overview, hasFeature, isLoading: subscriptionLoading } =
    useSubscription();

  const moduleAllowed = overview === null || hasFeature("leave");
  const query = useQuery({
    queryKey: queryKeys.analytics.leave(range),
    queryFn: () => getAdvancedLeaveAnalytics(range),
    enabled: moduleAllowed && !(subscriptionLoading && !overview),
    retry: false,
    staleTime: 60_000,
  });

  let content;

  if (!moduleAllowed) {
    content = (
      <FeatureLockedCard
        title={t("leave.lockedTitle")}
        description={t("leave.lockedDescription")}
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
          title={t("leave.lockedTitle")}
          description={t("leave.lockedDescription")}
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
    const emptyRequests = data.requests.total === 0;
    const empty =
      emptyRequests && data.utilization.length === 0;

    if (empty) {
      content = (
        <AnalyticsEmptyCard
          icon={CalendarDays}
          title={t("leave.emptyTitle")}
          description={t("leave.emptyDescription", { from, to })}
        />
      );
    } else {
      const formatDays = (value: number) =>
        formatNumber(value, locale, { maximumFractionDigits: 2 });
      const statusItems = [
        {
          key: "pending",
          label: t("leave.status.pending"),
          value: data.requests.pending,
        },
        {
          key: "approved",
          label: t("leave.status.approved"),
          value: data.requests.approved,
        },
        {
          key: "rejected",
          label: t("leave.status.rejected"),
          value: data.requests.rejected,
        },
        {
          key: "cancelled",
          label: t("leave.status.cancelled"),
          value: data.requests.cancelled,
        },
      ];
      const utilizationData = data.utilization.map((entry) => ({
        leaveType: entry.leaveTypeName,
        usedDays: entry.usedDays,
        remainingDays: entry.remainingDays,
      }));
      const totalUsed = sumNumbers(data.utilization.map((entry) => entry.usedDays));
      const totalRemaining = sumNumbers(
        data.utilization.map((entry) => entry.remainingDays),
      );
      const totalAllocated = sumNumbers(
        data.utilization.map((entry) => entry.allocatedDays),
      );

      content = (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={t("leave.cards.total")}
              value={formatNumber(data.requests.total, locale)}
              icon={CalendarDays}
              tone="primary"
            />
            <StatCard
              label={t("leave.cards.approved")}
              value={formatNumber(data.requests.approved, locale)}
              icon={UserRoundCheck}
              tone="success"
            />
            <StatCard
              label={t("leave.cards.pending")}
              value={formatNumber(data.requests.pending, locale)}
              icon={Clock}
              tone="warning"
            />
            <StatCard
              label={t("leave.cards.totalDays")}
              value={formatDays(data.requests.totalDays)}
              icon={CalendarRange}
              tone="teal"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <CategoryDonutChart
              title={t("leave.statusTitle")}
              description={t("leave.statusDescription", { from, to })}
              items={statusItems}
              totalValue={formatNumber(data.requests.total, locale)}
              totalLabel={t("leave.statusTotalLabel")}
              summary={t("leave.statusSummary", {
                total: formatNumber(data.requests.total, locale),
                approved: formatNumber(data.requests.approved, locale),
                pending: formatNumber(data.requests.pending, locale),
                rejected: formatNumber(data.requests.rejected, locale),
                cancelled: formatNumber(data.requests.cancelled, locale),
              })}
              emptyTitle={t("leave.statusEmptyTitle")}
              emptyDescription={t("leave.statusEmptyDescription")}
              emptyIcon={CalendarDays}
              labelHeader={t("leave.columns.status")}
              valueHeader={t("leave.columns.requests")}
              locale={locale}
            />

            <HorizontalBarChart
              title={t("leave.utilizationTitle")}
              description={t("leave.utilizationDescription", {
                year: formatNumber(data.year, locale, { useGrouping: false }),
              })}
              data={utilizationData}
              categoryKey="leaveType"
              series={[
                {
                  key: "usedDays",
                  label: t("leave.utilizationSeries.usedDays"),
                  formatValue: formatDays,
                },
                {
                  key: "remainingDays",
                  label: t("leave.utilizationSeries.remainingDays"),
                  formatValue: formatDays,
                },
              ]}
              locale={locale}
              emptyTitle={t("leave.utilizationEmptyTitle")}
              emptyDescription={t("leave.utilizationEmptyDescription", {
                year: formatNumber(data.year, locale, { useGrouping: false }),
              })}
              emptyIcon={CalendarRange}
              summary={t("leave.utilizationSummary", {
                types: formatNumber(data.utilization.length, locale),
                used: formatDays(totalUsed),
                remaining: formatDays(totalRemaining),
                allocated: formatDays(totalAllocated),
              })}
              columns={[
                t("leave.columns.leaveType"),
                t("leave.columns.usedDays"),
                t("leave.columns.remainingDays"),
              ]}
              rows={data.utilization.map((entry) => [
                entry.leaveTypeName,
                formatDays(entry.usedDays),
                formatDays(entry.remainingDays),
              ])}
              tableCaption={t("leave.utilizationTitle")}
              defaultFormatValue={formatDays}
              valueAxisFormatter={(value) =>
                formatNumber(value, locale, { maximumFractionDigits: 1 })
              }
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
      aria-labelledby="analytics-leave-title"
      className="flex flex-col gap-4"
    >
      <AnalyticsSectionHeading
        id="analytics-leave-title"
        title={t("leave.title")}
        description={t("leave.description")}
      />
      {content}
    </section>
  );
}
