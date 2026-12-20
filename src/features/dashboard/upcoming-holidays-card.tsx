"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarOff, LockKeyhole } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { getHolidays } from "@/lib/api/shifts-holidays";
import { getErrorMessage, isFeatureUnavailableError } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { cn } from "@/lib/utils/cn";
import { formatDateOnly } from "@/lib/utils/format";

interface UpcomingHolidaysCardProps {
  /** Date-only string (`YYYY-MM-DD`) from which upcoming holidays are listed. */
  fromDate: string;
  className?: string;
}

export function UpcomingHolidaysCard({ fromDate, className }: UpcomingHolidaysCardProps) {
  const t = useTranslations("dashboard.holidays");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();
  const { overview, hasFeature } = useSubscription();
  const canRead = can(PERMISSIONS.HOLIDAY_READ);
  const featuresKnown = overview !== null;
  const hasAttendance = !featuresKnown || hasFeature("attendance");
  const params = { from: fromDate, limit: 4, sortOrder: "asc" } as const;

  const holidaysQuery = useQuery({
    queryKey: queryKeys.holidays.list(params),
    queryFn: () => getHolidays(params),
    enabled: canRead && hasAttendance,
    staleTime: 60_000,
  });

  if (!canRead) {
    return null;
  }

  function renderLocked() {
    return (
      <Card className={cn("flex min-w-0 flex-col", className)}>
        <CardHeader>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription className="mt-1">{t("description")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col items-start gap-3">
          <div className="flex items-start gap-2.5 text-sm">
            <LockKeyhole className="mt-0.5 size-4 shrink-0 text-warning-strong" aria-hidden="true" />
            <div>
              <p className="font-medium text-foreground">{t("lockedTitle")}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {t("lockedDescription")}
              </p>
            </div>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/settings/subscription">{t("upgrade")}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!hasAttendance) {
    return renderLocked();
  }

  if (holidaysQuery.isError && isFeatureUnavailableError(holidaysQuery.error)) {
    return renderLocked();
  }

  const holidays = holidaysQuery.data?.data ?? [];

  return (
    <Card className={cn("flex min-w-0 flex-col", className)}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div className="min-w-0">
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription className="mt-1">{t("description")}</CardDescription>
        </div>
        <Button asChild variant="ghost" size="sm" className="shrink-0">
          <Link href="/holidays">{t("viewAll")}</Link>
        </Button>
      </CardHeader>
      <CardContent className="flex-1">
        {holidaysQuery.isLoading ? (
          <div className="flex flex-col gap-3" role="status" aria-label={tCommon("loading")}>
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="flex items-center gap-3">
                <Skeleton className="size-11 shrink-0 rounded-lg" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-3.5 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : holidaysQuery.isError ? (
          <ErrorState
            compact
            title={t("errorTitle")}
            description={getErrorMessage(holidaysQuery.error)}
            onRetry={() => void holidaysQuery.refetch()}
            retryLabel={tCommon("retry")}
          />
        ) : holidays.length === 0 ? (
          <EmptyState
            compact
            icon={CalendarOff}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {holidays.map((holiday) => (
              <li key={holiday.id} className="flex items-start gap-3">
                <time
                  dateTime={holiday.date}
                  className="flex size-11 shrink-0 flex-col items-center justify-center rounded-lg border border-border bg-surface-secondary text-center"
                >
                  <span className="font-display text-sm font-bold leading-none text-foreground">
                    {formatDateOnly(holiday.date, locale, { day: "numeric" })}
                  </span>
                  <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {formatDateOnly(holiday.date, locale, { month: "short" })}
                  </span>
                </time>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-medium text-foreground">{holiday.name}</p>
                    {holiday.isOptional ? (
                      <Badge variant="muted" size="sm">
                        {t("optional")}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatDateOnly(holiday.date, locale)}
                  </p>
                  {holiday.description ? (
                    <p className="mt-0.5 line-clamp-1 text-xs text-subtle-foreground">
                      {holiday.description}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
