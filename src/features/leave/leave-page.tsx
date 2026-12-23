"use client";

import { useState } from "react";
import { CalendarDays, ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { MyLeaveSection } from "./my-leave-section";
import { TeamLeaveRequestsSection } from "./team-leave-requests";

function LeavePageSkeleton() {
  const t = useTranslations("leave");
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <span className="sr-only">{t("loading")}</span>
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("header.title")}
        description={t("header.description")}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-28 w-full rounded-xl" />
        ))}
      </div>
      <Card>
        <CardContent className="space-y-3 p-4">
          <Skeleton className="h-10 w-full max-w-sm" />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </CardContent>
      </Card>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        <div className="space-y-3 p-4">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-3">
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="hidden h-4 w-24 sm:block" />
              <Skeleton className="h-4 w-12" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function LeaveAccessState() {
  const t = useTranslations("leave");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("access.title")}
        description={t("access.description")}
      />
      <Card>
        <EmptyState
          icon={ShieldAlert}
          title={t("access.title")}
          description={t("access.description")}
          action={
            <Button asChild variant="outline">
              <Link href="/dashboard">{t("access.action")}</Link>
            </Button>
          }
        />
      </Card>
    </div>
  );
}

function LeaveFeatureState() {
  const t = useTranslations("leave");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("header.title")}
        description={t("header.description")}
      />
      <FeatureLockedCard
        title={t("access.featureTitle")}
        description={t("access.featureDescription")}
        actionLabel={t("access.featureAction")}
        actionHref="/settings/subscription"
      />
    </div>
  );
}

export function LeavePage() {
  const t = useTranslations("leave");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();
  const [tab, setTab] = useState<string | null>(null);

  const canSelf = can(PERMISSIONS.LEAVE_SELF) || can(PERMISSIONS.LEAVE_APPLY);
  const canTeam =
    can(PERMISSIONS.LEAVE_READ) &&
    (can(PERMISSIONS.LEAVE_APPROVE) ||
      can(PERMISSIONS.EMPLOYEE_READ) ||
      can(PERMISSIONS.LEAVE_MANAGE));

  if (!canSelf && !canTeam) {
    return <LeaveAccessState />;
  }

  if (isLoading && !overview) {
    return <LeavePageSkeleton />;
  }

  if (overview && !hasFeature("leave")) {
    return <LeaveFeatureState />;
  }

  const defaultTab = canSelf ? "my" : "team";
  const activeTab =
    tab === "my" && canSelf ? "my" : tab === "team" && canTeam ? "team" : defaultTab;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("header.title")}
        description={t("header.description")}
      />
      <Tabs value={activeTab} onValueChange={setTab}>
        <TabsList aria-label={t("tabs.label")}>
          {canSelf ? (
            <TabsTrigger value="my">
              <CalendarDays aria-hidden="true" />
              {t("tabs.myLeave")}
            </TabsTrigger>
          ) : null}
          {canTeam ? (
            <TabsTrigger value="team">
              <ShieldAlert aria-hidden="true" />
              {t("tabs.teamRequests")}
            </TabsTrigger>
          ) : null}
        </TabsList>
        {canSelf ? (
          <TabsContent value="my">
            <MyLeaveSection />
          </TabsContent>
        ) : null}
        {canTeam ? (
          <TabsContent value="team">
            <TeamLeaveRequestsSection />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}
