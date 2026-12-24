"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/shared/page-header";
import type { DateRange } from "@/features/dashboard/dashboard-utils";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useSubscription } from "@/lib/subscription/subscription-context";
import {
  defaultAnalyticsRange,
} from "./analytics-config";
import { AnalyticsRangeControl } from "./analytics-range-control";
import {
  AnalyticsAccessState,
  AnalyticsFeatureState,
  AnalyticsSkeleton,
} from "./analytics-states";
import { AttendanceAnalyticsSection } from "./attendance-analytics-section";
import { HeadcountAnalyticsSection } from "./headcount-analytics-section";
import { LeaveAnalyticsSection } from "./leave-analytics-section";
import { PayrollAnalyticsSection } from "./payroll-analytics-section";
import { PerformanceAnalyticsSection } from "./performance-analytics-section";
import { RecruitmentAnalyticsSection } from "./recruitment-analytics-section";

export function AnalyticsPage() {
  const t = useTranslations("analytics");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  const canView = can(PERMISSIONS.ANALYTICS_ADVANCED);
  const header = {
    eyebrow: t("header.eyebrow"),
    title: t("header.title"),
    description: t("header.description"),
  };

  if (!canView) {
    return <AnalyticsAccessState header={header} />;
  }

  if (isLoading && !overview) {
    return <AnalyticsSkeleton header={header} loadingLabel={t("loading")} />;
  }

  if (overview && !hasFeature("advanced_analytics")) {
    return <AnalyticsFeatureState header={header} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={header.eyebrow}
        title={header.title}
        description={header.description}
      />
      <AnalyticsWorkspace />
    </div>
  );
}

function AnalyticsWorkspace() {
  const [appliedRange, setAppliedRange] = useState<DateRange>(() =>
    defaultAnalyticsRange(),
  );

  return (
    <div className="flex flex-col gap-8">
      <AnalyticsRangeControl
        appliedRange={appliedRange}
        onChange={setAppliedRange}
      />
      <HeadcountAnalyticsSection range={appliedRange} />
      <AttendanceAnalyticsSection range={appliedRange} />
      <LeaveAnalyticsSection range={appliedRange} />
      <PayrollAnalyticsSection range={appliedRange} />
      <RecruitmentAnalyticsSection range={appliedRange} />
      <PerformanceAnalyticsSection range={appliedRange} />
    </div>
  );
}
