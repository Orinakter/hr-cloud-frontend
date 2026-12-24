"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Briefcase,
  Clock,
  UserPlus,
  UserRoundCheck,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { FunnelChart } from "@/components/charts/funnel-chart";
import { StatCard } from "@/components/shared/stat-card";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import type { DateRange } from "@/features/dashboard/dashboard-utils";
import { getRecruitmentAnalytics } from "@/lib/api/analytics";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import {
  formatDateOnly,
  formatNumber,
  formatRate,
} from "@/lib/utils/format";
import {
  RECRUITMENT_STAGE_KEYS,
  RECRUITMENT_STAGE_ORDER,
} from "./analytics-config";
import { resolveAnalyticsError } from "./analytics-errors";
import {
  AnalyticsEmptyCard,
  AnalyticsErrorCard,
  AnalyticsForbiddenCard,
  AnalyticsLoadingCard,
  AnalyticsSectionHeading,
} from "./analytics-section-states";

export function RecruitmentAnalyticsSection({ range }: { range: DateRange }) {
  const t = useTranslations("analytics");
  const tRecruitment = useTranslations("recruitment");
  const locale = useLocale();
  const { overview, hasFeature, isLoading: subscriptionLoading } =
    useSubscription();

  const moduleAllowed = overview === null || hasFeature("recruitment");
  const query = useQuery({
    queryKey: queryKeys.analytics.recruitment(range),
    queryFn: () => getRecruitmentAnalytics(range),
    enabled: moduleAllowed && !(subscriptionLoading && !overview),
    retry: false,
    staleTime: 60_000,
  });

  let content;

  if (!moduleAllowed) {
    content = (
      <FeatureLockedCard
        title={t("recruitment.lockedTitle")}
        description={t("recruitment.lockedDescription")}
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
          title={t("recruitment.lockedTitle")}
          description={t("recruitment.lockedDescription")}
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
    const empty = data.openings.total === 0 && data.applicants.total === 0;

    if (empty) {
      content = (
        <AnalyticsEmptyCard
          icon={Briefcase}
          title={t("recruitment.emptyTitle")}
          description={t("recruitment.emptyDescription", { from, to })}
        />
      );
    } else {
      const stages = RECRUITMENT_STAGE_ORDER.map((stage) => ({
        key: stage,
        label: tRecruitment(RECRUITMENT_STAGE_KEYS[stage]),
        value: data.applicants.stages[stage],
      }));
      const averageTimeToHire =
        data.averageTimeToHireDays === null
          ? t("notAvailable")
          : t("recruitment.timeToHireValue", {
              days: formatNumber(data.averageTimeToHireDays, locale, {
                maximumFractionDigits: 2,
              }),
            });

      content = (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={t("recruitment.cards.openings")}
              value={formatNumber(data.openings.open, locale)}
              hint={t("recruitment.openingsHint", {
                open: formatNumber(data.openings.open, locale),
                total: formatNumber(data.openings.total, locale),
              })}
              icon={Briefcase}
              tone="primary"
            />
            <StatCard
              label={t("recruitment.cards.applicants")}
              value={formatNumber(data.applicants.total, locale)}
              hint={t("recruitment.hiresHint", {
                rate: formatRate(data.hireRate, locale),
              })}
              icon={UserPlus}
              tone="teal"
            />
            <StatCard
              label={t("recruitment.cards.hires")}
              value={formatNumber(data.hires, locale)}
              icon={UserRoundCheck}
              tone="success"
            />
            <StatCard
              label={t("recruitment.cards.timeToHire")}
              value={averageTimeToHire}
              hint={t("recruitment.timeToHireHint")}
              icon={Clock}
              tone="violet"
            />
          </div>

          <FunnelChart
            title={t("recruitment.funnelTitle")}
            description={t("recruitment.funnelDescription", { from, to })}
            stages={stages}
            locale={locale}
            summary={t("recruitment.funnelSummary", {
              applicants: formatNumber(data.applicants.total, locale),
              stages: formatNumber(RECRUITMENT_STAGE_ORDER.length, locale, {
                useGrouping: false,
              }),
              hires: formatNumber(data.hires, locale),
              hireRate: formatRate(data.hireRate, locale),
              avg: averageTimeToHire,
            })}
            columns={[
              t("recruitment.columns.stage"),
              t("recruitment.columns.applicants"),
            ]}
            rows={stages.map((stage) => [
              stage.label,
              formatNumber(stage.value, locale),
            ])}
            tableCaption={t("recruitment.funnelTitle")}
            emptyTitle={t("recruitment.funnelEmptyTitle")}
            emptyDescription={t("recruitment.funnelEmptyDescription", {
              from,
              to,
            })}
            emptyIcon={Briefcase}
          />
        </>
      );
    }
  } else {
    content = null;
  }

  return (
    <section
      aria-labelledby="analytics-recruitment-title"
      className="flex flex-col gap-4"
    >
      <AnalyticsSectionHeading
        id="analytics-recruitment-title"
        title={t("recruitment.title")}
        description={t("recruitment.description")}
      />
      {content}
    </section>
  );
}
