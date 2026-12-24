"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ClipboardList,
  MessageSquare,
  Star,
  Target,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { BarTrendChart } from "@/components/charts/bar-trend-chart";
import { CategoryDonutChart } from "@/components/charts/category-donut-chart";
import { StatCard } from "@/components/shared/stat-card";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import type { DateRange } from "@/features/dashboard/dashboard-utils";
import { getPerformanceAnalytics } from "@/lib/api/analytics";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import {
  formatDateOnly,
  formatNumber,
  formatRate,
} from "@/lib/utils/format";
import {
  FEEDBACK_TYPE_KEYS,
  FEEDBACK_TYPE_ORDER,
  GOAL_STATUS_KEYS,
  GOAL_STATUS_ORDER,
  REVIEW_STATUS_KEYS,
  REVIEW_STATUS_ORDER,
} from "./analytics-config";
import { resolveAnalyticsError } from "./analytics-errors";
import {
  AnalyticsEmptyCard,
  AnalyticsErrorCard,
  AnalyticsForbiddenCard,
  AnalyticsLoadingCard,
  AnalyticsSectionHeading,
} from "./analytics-section-states";

export function PerformanceAnalyticsSection({ range }: { range: DateRange }) {
  const t = useTranslations("analytics");
  const tPerformance = useTranslations("performance");
  const locale = useLocale();
  const { overview, hasFeature, isLoading: subscriptionLoading } =
    useSubscription();

  const moduleAllowed = overview === null || hasFeature("performance");
  const query = useQuery({
    queryKey: queryKeys.analytics.performance(range),
    queryFn: () => getPerformanceAnalytics(range),
    enabled: moduleAllowed && !(subscriptionLoading && !overview),
    retry: false,
    staleTime: 60_000,
  });

  let content;

  if (!moduleAllowed) {
    content = (
      <FeatureLockedCard
        title={t("performance.lockedTitle")}
        description={t("performance.lockedDescription")}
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
          title={t("performance.lockedTitle")}
          description={t("performance.lockedDescription")}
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
      data.reviews.total === 0 &&
      data.goals.total === 0 &&
      data.feedback.total === 0;

    if (empty) {
      content = (
        <AnalyticsEmptyCard
          icon={ClipboardList}
          title={t("performance.emptyTitle")}
          description={t("performance.emptyDescription", { from, to })}
        />
      );
    } else {
      function formatReviewStatus(value: string): string {
        if (value === "DRAFT" || value === "SUBMITTED" || value === "COMPLETED") {
          return tPerformance(REVIEW_STATUS_KEYS[value]);
        }
        return value;
      }
      function formatGoalStatus(value: string): string {
        if (
          value === "NOT_STARTED" ||
          value === "IN_PROGRESS" ||
          value === "COMPLETED" ||
          value === "CANCELLED"
        ) {
          return tPerformance(GOAL_STATUS_KEYS[value]);
        }
        return value;
      }

      const reviewData = REVIEW_STATUS_ORDER.map((status) => ({
        status,
        count: data.reviews.byStatus[status],
      }));
      const goalData = GOAL_STATUS_ORDER.map((status) => ({
        status,
        count: data.goals.byStatus[status],
      }));
      const feedbackItems = FEEDBACK_TYPE_ORDER.map((type) => ({
        key: type,
        label: tPerformance(FEEDBACK_TYPE_KEYS[type]),
        value: data.feedback.byType[type],
      }));
      const countFormat = (value: number) => formatNumber(value, locale);

      content = (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={t("performance.cards.reviews")}
              value={formatNumber(data.reviews.total, locale)}
              hint={t("performance.reviewsHint", {
                rate: formatRate(data.reviews.completionRate, locale),
              })}
              icon={ClipboardList}
              tone="primary"
            />
            <StatCard
              label={t("performance.cards.rating")}
              value={
                data.reviews.averageRating === null
                  ? t("notAvailable")
                  : formatNumber(data.reviews.averageRating, locale, {
                      maximumFractionDigits: 2,
                    })
              }
              icon={Star}
              tone="warning"
            />
            <StatCard
              label={t("performance.cards.goals")}
              value={formatNumber(data.goals.total, locale)}
              hint={
                data.goals.averageProgress === null
                  ? t("notAvailable")
                  : t("performance.goalsHint", {
                      rate: formatRate(data.goals.averageProgress, locale),
                    })
              }
              icon={Target}
              tone="teal"
            />
            <StatCard
              label={t("performance.cards.feedback")}
              value={formatNumber(data.feedback.total, locale)}
              icon={MessageSquare}
              tone="violet"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <BarTrendChart
              title={t("performance.reviewsChartTitle")}
              description={t("performance.reviewsChartDescription", {
                from,
                to,
              })}
              data={data.reviews.total > 0 ? reviewData : []}
              xKey="status"
              series={[
                {
                  key: "count",
                  label: t("performance.cards.reviews"),
                  formatValue: countFormat,
                },
              ]}
              locale={locale}
              summary={t("performance.reviewsSummary", {
                total: formatNumber(data.reviews.total, locale),
                draft: formatNumber(data.reviews.byStatus.DRAFT, locale),
                submitted: formatNumber(data.reviews.byStatus.SUBMITTED, locale),
                completed: formatNumber(data.reviews.byStatus.COMPLETED, locale),
              })}
              columns={[
                t("performance.columns.status"),
                t("performance.columns.count"),
              ]}
              rows={reviewData.map((entry) => [
                formatReviewStatus(entry.status),
                formatNumber(entry.count, locale),
              ])}
              tableCaption={t("performance.reviewsChartTitle")}
              emptyTitle={t("performance.reviewsEmptyTitle")}
              emptyDescription={t("performance.reviewsEmptyDescription")}
              emptyIcon={ClipboardList}
              formatXLabel={formatReviewStatus}
              formatXTooltipLabel={formatReviewStatus}
              defaultFormatValue={countFormat}
              leftAxisFormatter={(value) =>
                formatNumber(value, locale, { maximumFractionDigits: 0 })
              }
            />

            <BarTrendChart
              title={t("performance.goalsChartTitle")}
              description={t("performance.goalsChartDescription", { from, to })}
              data={data.goals.total > 0 ? goalData : []}
              xKey="status"
              series={[
                {
                  key: "count",
                  label: t("performance.cards.goals"),
                  formatValue: countFormat,
                },
              ]}
              locale={locale}
              summary={t("performance.goalsSummary", {
                total: formatNumber(data.goals.total, locale),
                notStarted: formatNumber(data.goals.byStatus.NOT_STARTED, locale),
                inProgress: formatNumber(data.goals.byStatus.IN_PROGRESS, locale),
                completed: formatNumber(data.goals.byStatus.COMPLETED, locale),
                cancelled: formatNumber(data.goals.byStatus.CANCELLED, locale),
              })}
              columns={[
                t("performance.columns.status"),
                t("performance.columns.count"),
              ]}
              rows={goalData.map((entry) => [
                formatGoalStatus(entry.status),
                formatNumber(entry.count, locale),
              ])}
              tableCaption={t("performance.goalsChartTitle")}
              emptyTitle={t("performance.goalsEmptyTitle")}
              emptyDescription={t("performance.goalsEmptyDescription")}
              emptyIcon={Target}
              formatXLabel={formatGoalStatus}
              formatXTooltipLabel={formatGoalStatus}
              defaultFormatValue={countFormat}
              leftAxisFormatter={(value) =>
                formatNumber(value, locale, { maximumFractionDigits: 0 })
              }
            />
          </div>

          <CategoryDonutChart
            title={t("performance.feedbackChartTitle")}
            description={t("performance.feedbackChartDescription", { from, to })}
            items={feedbackItems}
            totalValue={formatNumber(data.feedback.total, locale)}
            totalLabel={t("performance.feedbackTotalLabel")}
            summary={t("performance.feedbackSummary", {
              total: formatNumber(data.feedback.total, locale),
              praise: formatNumber(data.feedback.byType.PRAISE, locale),
              constructive: formatNumber(
                data.feedback.byType.CONSTRUCTIVE,
                locale,
              ),
              general: formatNumber(data.feedback.byType.GENERAL, locale),
            })}
            emptyTitle={t("performance.feedbackEmptyTitle")}
            emptyDescription={t("performance.feedbackEmptyDescription")}
            emptyIcon={MessageSquare}
            labelHeader={t("performance.columns.feedbackType")}
            valueHeader={t("performance.columns.entries")}
            locale={locale}
          />
        </>
      );
    }
  } else {
    content = null;
  }

  return (
    <section
      aria-labelledby="analytics-performance-title"
      className="flex flex-col gap-4"
    >
      <AnalyticsSectionHeading
        id="analytics-performance-title"
        title={t("performance.title")}
        description={t("performance.description")}
      />
      {content}
    </section>
  );
}
