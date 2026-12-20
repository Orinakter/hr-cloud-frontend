"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { formatNumber } from "@/lib/utils/format";
import type { PerformanceDashboardSnapshot } from "@/types/api";

interface PendingApprovalsCardProps {
  pendingLeaveRequests: number | null;
  pendingLeaveLoading?: boolean;
  performance: PerformanceDashboardSnapshot | null;
  className?: string;
}

export function PendingApprovalsCard({
  pendingLeaveRequests,
  pendingLeaveLoading = false,
  performance,
  className,
}: PendingApprovalsCardProps) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const { can } = useAuth();

  const canReviewLeave =
    can(PERMISSIONS.LEAVE_READ) || can(PERMISSIONS.LEAVE_APPROVE) || can(PERMISSIONS.LEAVE_MANAGE);
  const canReviewPerformance =
    can(PERMISSIONS.PERFORMANCE_READ) || can(PERMISSIONS.PERFORMANCE_MANAGE);

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{t("pending.title")}</CardTitle>
        <CardDescription className="mt-1">{t("pending.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col divide-y divide-border">
          <li className="flex flex-col gap-3 py-3 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">{t("pending.leaveLabel")}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{t("pending.leaveHint")}</p>
            </div>
            <div className="flex items-center gap-3 sm:shrink-0">
              {pendingLeaveLoading ? (
                <Skeleton className="h-7 w-12" />
              ) : pendingLeaveRequests === null ? (
                <span className="text-sm font-medium text-muted-foreground">
                  {t("kpis.unavailable")}
                </span>
              ) : (
                <span className="font-display text-2xl font-bold leading-none text-foreground tabular-nums">
                  {formatNumber(pendingLeaveRequests, locale)}
                </span>
              )}
              {canReviewLeave ? (
                <Button asChild variant="outline" size="sm">
                  <Link href="/leave">{t("pending.reviewLeave")}</Link>
                </Button>
              ) : null}
            </div>
          </li>
          <li className="flex flex-col gap-3 py-3 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">{t("pending.performanceLabel")}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {performance
                  ? t("pending.performanceHint", {
                      count: formatNumber(performance.activeGoals, locale),
                    })
                  : t("pending.performanceUnavailable")}
              </p>
            </div>
            <div className="flex items-center gap-3 sm:shrink-0">
              {performance ? (
                <span className="font-display text-2xl font-bold leading-none text-foreground tabular-nums">
                  {formatNumber(performance.pendingReviews, locale)}
                </span>
              ) : (
                <span className="text-sm font-medium text-muted-foreground">
                  {t("kpis.unavailable")}
                </span>
              )}
              {canReviewPerformance ? (
                <Button asChild variant="outline" size="sm">
                  <Link href="/performance">{t("pending.reviewPerformance")}</Link>
                </Button>
              ) : null}
            </div>
          </li>
        </ul>
      </CardContent>
    </Card>
  );
}
