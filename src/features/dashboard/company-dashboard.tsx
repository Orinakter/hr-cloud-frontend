"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ErrorState } from "@/components/shared/error-state";
import { getDashboardMetrics } from "@/lib/api/analytics";
import { getErrorMessage, isFeatureUnavailableError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { toDateInputValue } from "@/lib/utils/format";
import { AdvancedAnalyticsSection } from "./advanced-analytics-section";
import { CompanyOverview } from "./company-overview";
import { CoreSnapshotDashboard } from "./core-snapshot-dashboard";
import { DashboardSkeleton } from "./dashboard-skeleton";
import { PendingApprovalsCard } from "./pending-approvals-card";
import { QuickActionsCard } from "./quick-actions-card";
import { RecentNotificationsCard } from "./recent-notifications-card";
import { UpcomingHolidaysCard } from "./upcoming-holidays-card";

/**
 * Company dashboard for roles with `analytics:view`. Uses `GET /analytics/dashboard`
 * when the plan includes `basic_reports`, and falls back to a live core snapshot
 * (employee / attendance / leave counts) with an upgrade callout otherwise.
 */
export function CompanyDashboard() {
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  const {
    overview,
    isLoading: subscriptionLoading,
    error: subscriptionError,
    refetch: refetchSubscription,
    hasFeature,
  } = useSubscription();

  const featuresKnown = overview !== null;
  const hasBasicReports = !featuresKnown || hasFeature("basic_reports");
  const canUseDashboardEndpoint =
    !subscriptionLoading && hasBasicReports && (overview !== null || !subscriptionError);

  const dashboardQuery = useQuery({
    queryKey: queryKeys.analytics.dashboard,
    queryFn: getDashboardMetrics,
    enabled: canUseDashboardEndpoint,
    staleTime: 60_000,
  });

  if (subscriptionLoading && !overview) {
    return <DashboardSkeleton label={t("loading")} />;
  }

  if (subscriptionError && !overview) {
    return (
      <ErrorState
        title={t("subscriptionErrorTitle")}
        description={t("subscriptionErrorDescription")}
        onRetry={() => void refetchSubscription()}
        retryLabel={tCommon("retry")}
      />
    );
  }

  const featureUnavailable = isFeatureUnavailableError(dashboardQuery.error);

  if ((featuresKnown && !hasBasicReports) || featureUnavailable) {
    return <CoreSnapshotDashboard />;
  }

  if (dashboardQuery.isLoading) {
    return <DashboardSkeleton label={t("loading")} />;
  }

  if (dashboardQuery.isError) {
    return (
      <ErrorState
        title={t("company.errorTitle")}
        description={getErrorMessage(dashboardQuery.error)}
        onRetry={() => void dashboardQuery.refetch()}
        retryLabel={tCommon("retry")}
      />
    );
  }

  const metrics = dashboardQuery.data;
  if (!metrics) {
    return <DashboardSkeleton label={t("loading")} />;
  }

  const today = toDateInputValue();

  return (
    <div className="flex flex-col gap-6">
      <CompanyOverview metrics={metrics} />
      <AdvancedAnalyticsSection />

      <div className="grid gap-4 lg:grid-cols-2">
        <RecentNotificationsCard className="min-w-0" />
        <UpcomingHolidaysCard fromDate={today} className="min-w-0" />
        <PendingApprovalsCard
          pendingLeaveRequests={metrics.pendingLeaveRequests}
          performance={metrics.performance}
          className="min-w-0"
        />
        <QuickActionsCard className="min-w-0" />
      </div>
    </div>
  );
}
