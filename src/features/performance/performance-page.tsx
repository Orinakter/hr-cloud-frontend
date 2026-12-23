"use client";

import { useState } from "react";
import { ClipboardList, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/page-header";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { MyReviewsSection } from "./my-reviews-section";
import { PerformanceReviewsDirectory } from "./performance-reviews-directory";
import {
  PerformanceAccessState,
  PerformanceFeatureState,
  PerformanceSkeleton,
} from "./performance-states";

type PerformanceTab = "reviews" | "my";

export function PerformancePage() {
  const t = useTranslations("performance");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();
  const [tab, setTab] = useState<string | null>(null);

  const canRead = can(PERMISSIONS.PERFORMANCE_READ);
  const canManage = can(PERMISSIONS.PERFORMANCE_MANAGE);
  const canSelf = can(PERMISSIONS.PERFORMANCE_SELF);

  if (!canRead && !canSelf && !canManage) {
    return <PerformanceAccessState />;
  }

  if (isLoading && !overview) {
    return <PerformanceSkeleton />;
  }

  if (overview && !hasFeature("performance")) {
    return <PerformanceFeatureState />;
  }

  if (!canRead && !canSelf) {
    return <PerformanceAccessState />;
  }

  const defaultTab: PerformanceTab = canRead ? "reviews" : "my";
  const allowedTabs: PerformanceTab[] = [
    ...(canRead ? (["reviews"] as const) : []),
    ...(canSelf ? (["my"] as const) : []),
  ];
  const activeTab =
    tab !== null && (allowedTabs as readonly string[]).includes(tab)
      ? (tab as PerformanceTab)
      : defaultTab;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("header.title")}
        description={t("header.description")}
      />
      <Tabs value={activeTab} onValueChange={setTab}>
        <TabsList aria-label={t("tabs.label")}>
          {canRead ? (
            <TabsTrigger value="reviews">
              <ClipboardList aria-hidden="true" />
              {t("tabs.reviews")}
            </TabsTrigger>
          ) : null}
          {canSelf ? (
            <TabsTrigger value="my">
              <UserRound aria-hidden="true" />
              {t("tabs.my")}
            </TabsTrigger>
          ) : null}
        </TabsList>

        {canRead ? (
          <TabsContent value="reviews">
            <PerformanceReviewsDirectory />
          </TabsContent>
        ) : null}
        {canSelf ? (
          <TabsContent value="my">
            <MyReviewsSection />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}
