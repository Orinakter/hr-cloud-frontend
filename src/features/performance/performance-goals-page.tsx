"use client";

import { useState } from "react";
import { Target, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/page-header";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { MyGoalsSection } from "./my-goals-section";
import { PerformanceGoalsDirectory } from "./performance-goals-directory";
import {
  PerformanceAccessState,
  PerformanceFeatureState,
  PerformanceSkeleton,
} from "./performance-states";

type GoalsTab = "goals" | "my";

export function PerformanceGoalsPage() {
  const t = useTranslations("performance");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();
  const [tab, setTab] = useState<string | null>(null);

  const canRead = can(PERMISSIONS.PERFORMANCE_READ);
  const canManage = can(PERMISSIONS.PERFORMANCE_MANAGE);
  const canSelf = can(PERMISSIONS.PERFORMANCE_SELF);

  const header = {
    eyebrow: t("goalsHeader.eyebrow"),
    title: t("goalsHeader.title"),
    description: t("goalsHeader.description"),
  };

  if (!canRead && !canSelf && !canManage) {
    return (
      <PerformanceAccessState
        header={header}
        title={t("goals.accessTitle")}
        description={t("goals.accessDescription")}
      />
    );
  }

  if (isLoading && !overview) {
    return <PerformanceSkeleton header={header} loadingLabel={t("goals.loading")} />;
  }

  if (overview && !hasFeature("performance")) {
    return <PerformanceFeatureState header={header} />;
  }

  if (!canRead && !canSelf) {
    return (
      <PerformanceAccessState
        header={header}
        title={t("goals.accessTitle")}
        description={t("goals.accessDescription")}
      />
    );
  }

  const defaultTab: GoalsTab = canRead ? "goals" : "my";
  const allowedTabs: GoalsTab[] = [
    ...(canRead ? (["goals"] as const) : []),
    ...(canSelf ? (["my"] as const) : []),
  ];
  const activeTab =
    tab !== null && (allowedTabs as readonly string[]).includes(tab)
      ? (tab as GoalsTab)
      : defaultTab;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={header.eyebrow}
        title={header.title}
        description={header.description}
      />
      <Tabs value={activeTab} onValueChange={setTab}>
        <TabsList aria-label={t("tabs.goalsLabel")}>
          {canRead ? (
            <TabsTrigger value="goals">
              <Target aria-hidden="true" />
              {t("tabs.goals")}
            </TabsTrigger>
          ) : null}
          {canSelf ? (
            <TabsTrigger value="my">
              <UserRound aria-hidden="true" />
              {t("tabs.myGoals")}
            </TabsTrigger>
          ) : null}
        </TabsList>

        {canRead ? (
          <TabsContent value="goals">
            <PerformanceGoalsDirectory />
          </TabsContent>
        ) : null}
        {canSelf ? (
          <TabsContent value="my">
            <MyGoalsSection />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}
