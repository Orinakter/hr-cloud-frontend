"use client";

import { useState } from "react";
import { MessageSquare, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/page-header";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { MyFeedbackSection } from "./my-feedback-section";
import { PerformanceFeedbackDirectory } from "./performance-feedback-directory";
import {
  PerformanceAccessState,
  PerformanceFeatureState,
  PerformanceSkeleton,
} from "./performance-states";

type FeedbackTab = "feedback" | "my";

export function PerformanceFeedbackPage() {
  const t = useTranslations("performance");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();
  const [tab, setTab] = useState<string | null>(null);

  const canRead = can(PERMISSIONS.PERFORMANCE_READ);
  const canManage = can(PERMISSIONS.PERFORMANCE_MANAGE);
  const canSelf = can(PERMISSIONS.PERFORMANCE_SELF);

  const header = {
    eyebrow: t("feedbackHeader.eyebrow"),
    title: t("feedbackHeader.title"),
    description: t("feedbackHeader.description"),
  };

  if (!canRead && !canSelf && !canManage) {
    return (
      <PerformanceAccessState
        header={header}
        title={t("feedback.accessTitle")}
        description={t("feedback.accessDescription")}
      />
    );
  }

  if (isLoading && !overview) {
    return <PerformanceSkeleton header={header} loadingLabel={t("feedback.loading")} />;
  }

  if (overview && !hasFeature("performance")) {
    return <PerformanceFeatureState header={header} />;
  }

  if (!canRead && !canSelf) {
    return (
      <PerformanceAccessState
        header={header}
        title={t("feedback.accessTitle")}
        description={t("feedback.accessDescription")}
      />
    );
  }

  const defaultTab: FeedbackTab = canRead ? "feedback" : "my";
  const allowedTabs: FeedbackTab[] = [
    ...(canRead ? (["feedback"] as const) : []),
    ...(canSelf ? (["my"] as const) : []),
  ];
  const activeTab =
    tab !== null && (allowedTabs as readonly string[]).includes(tab)
      ? (tab as FeedbackTab)
      : defaultTab;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={header.eyebrow}
        title={header.title}
        description={header.description}
      />
      <Tabs value={activeTab} onValueChange={setTab}>
        <TabsList aria-label={t("tabs.feedbackLabel")}>
          {canRead ? (
            <TabsTrigger value="feedback">
              <MessageSquare aria-hidden="true" />
              {t("tabs.feedback")}
            </TabsTrigger>
          ) : null}
          {canSelf ? (
            <TabsTrigger value="my">
              <UserRound aria-hidden="true" />
              {t("tabs.myFeedback")}
            </TabsTrigger>
          ) : null}
        </TabsList>

        {canRead ? (
          <TabsContent value="feedback">
            <PerformanceFeedbackDirectory />
          </TabsContent>
        ) : null}
        {canSelf ? (
          <TabsContent value="my">
            <MyFeedbackSection />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}
