"use client";

import { useState } from "react";
import { CalendarCheck, CalendarDays, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/page-header";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { AttendanceReportSection } from "./attendance-report-section";
import { HeadcountReportSection } from "./headcount-report-section";
import { LeaveReportSection } from "./leave-report-section";
import { isReportTab, type ReportTab } from "./reports-config";
import {
  ReportsAccessState,
  ReportsFeatureState,
  ReportsSkeleton,
} from "./reports-states";

export function ReportsPage() {
  const t = useTranslations("reports");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  const canView = can(PERMISSIONS.REPORTS_VIEW);
  const header = {
    eyebrow: t("header.eyebrow"),
    title: t("header.title"),
    description: t("header.description"),
  };

  if (!canView) {
    return <ReportsAccessState header={header} />;
  }

  if (isLoading && !overview) {
    return <ReportsSkeleton header={header} loadingLabel={t("loading")} />;
  }

  if (overview && !hasFeature("basic_reports")) {
    return <ReportsFeatureState header={header} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={header.eyebrow}
        title={header.title}
        description={header.description}
      />
      <ReportsWorkspace />
    </div>
  );
}

function ReportsWorkspace() {
  const t = useTranslations("reports");
  const [activeTab, setActiveTab] = useState<ReportTab>("headcount");

  return (
    <Tabs
      value={activeTab}
      onValueChange={(value) => {
        if (isReportTab(value)) {
          setActiveTab(value);
        }
      }}
    >
      <TabsList aria-label={t("header.title")}>
        <TabsTrigger value="headcount">
          <Users aria-hidden="true" />
          {t("tabs.headcount")}
        </TabsTrigger>
        <TabsTrigger value="attendance">
          <CalendarCheck aria-hidden="true" />
          {t("tabs.attendance")}
        </TabsTrigger>
        <TabsTrigger value="leave">
          <CalendarDays aria-hidden="true" />
          {t("tabs.leave")}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="headcount">
        <HeadcountReportSection />
      </TabsContent>
      <TabsContent value="attendance">
        <AttendanceReportSection />
      </TabsContent>
      <TabsContent value="leave">
        <LeaveReportSection />
      </TabsContent>
    </Tabs>
  );
}
