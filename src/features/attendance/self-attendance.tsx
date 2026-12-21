"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ShieldAlert, UserX } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import { getMyAttendance } from "@/lib/api/attendance";
import {
  isFeatureUnavailableError,
  isForbiddenError,
} from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDateOnly, toDateInputValue } from "@/lib/utils/format";
import {
  isEmployeeProfileRequiredError,
} from "./attendance-errors";
import { buildTodayAttendanceQuery } from "./attendance-utils";
import { SelfAttendanceCheckCard } from "./self-attendance-check-card";
import { SelfAttendanceHistory } from "./self-attendance-history";

function SelfAttendanceSkeleton({ label }: { label: string }) {
  const t = useTranslations("attendance");
  const tCommon = useTranslations("common");
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("header.title")}
        description={t("header.description")}
      />
      <Card>
        <CardContent className="space-y-4 p-5 sm:p-6">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-20 w-full rounded-lg" />
            ))}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="space-y-3 p-5 sm:p-6">
          <Skeleton className="h-5 w-52" />
          <Skeleton className="h-4 w-80 max-w-full" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </CardContent>
      </Card>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        <div className="space-y-3 p-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="flex items-center gap-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-16" />
              <Skeleton className="hidden h-4 flex-1 sm:block" />
            </div>
          ))}
        </div>
        <span className="sr-only">{tCommon("loading")}</span>
      </div>
    </div>
  );
}

function SelfAttendanceAccessState() {
  const t = useTranslations("attendance");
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

function SelfAttendanceFeatureState() {
  const t = useTranslations("attendance");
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

function SelfAttendanceProfileRequiredState() {
  const t = useTranslations("attendance");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("header.title")}
        description={t("header.description")}
      />
      <Card>
        <EmptyState
          icon={UserX}
          title={t("access.profileTitle")}
          description={t("access.profileDescription")}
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

function SelfAttendanceContent() {
  const t = useTranslations("attendance");
  const locale = useLocale();
  const [today] = useState(() => toDateInputValue());
  const todayQueryParams = useMemo(() => buildTodayAttendanceQuery(today), [today]);

  const todayQuery = useQuery({
    queryKey: queryKeys.attendance.me(todayQueryParams),
    queryFn: () => getMyAttendance(todayQueryParams),
    retry: false,
    staleTime: 30_000,
  });

  if (todayQuery.isError && isFeatureUnavailableError(todayQuery.error)) {
    return <SelfAttendanceFeatureState />;
  }

  if (todayQuery.isError && isForbiddenError(todayQuery.error)) {
    return <SelfAttendanceAccessState />;
  }

  if (todayQuery.isError && isEmployeeProfileRequiredError(todayQuery.error)) {
    return <SelfAttendanceProfileRequiredState />;
  }

  const todayRecord = todayQuery.data?.data[0] ?? null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("header.title")}
        description={t("header.description")}
        actions={
          <Badge variant="outline" size="lg" className="tabular-nums">
            <CalendarDays aria-hidden="true" />
            {formatDateOnly(today, locale)}
          </Badge>
        }
      />
      <SelfAttendanceCheckCard
        today={today}
        record={todayRecord}
        isLoading={todayQuery.isLoading}
        isError={todayQuery.isError}
        error={todayQuery.error}
        onRetry={() => void todayQuery.refetch()}
      />
      <SelfAttendanceHistory />
    </div>
  );
}

export function SelfAttendance() {
  const t = useTranslations("attendance");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  if (!can(PERMISSIONS.ATTENDANCE_SELF)) {
    return <SelfAttendanceAccessState />;
  }

  if (isLoading && !overview) {
    return <SelfAttendanceSkeleton label={t("loading")} />;
  }

  if (overview && !hasFeature("attendance")) {
    return <SelfAttendanceFeatureState />;
  }

  return <SelfAttendanceContent />;
}
