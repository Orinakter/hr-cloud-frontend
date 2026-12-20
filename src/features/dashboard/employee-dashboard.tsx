"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Clock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { getErrorMessage, isFeatureUnavailableError } from "@/lib/api/errors";
import { getMyAttendance } from "@/lib/api/attendance";
import { getMyEmployee } from "@/lib/api/employees";
import { getMyLeaveBalances, getMyLeaveRequests } from "@/lib/api/leave";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import {
  formatDateOnly,
  formatMinutes,
  formatNumber,
  formatTime,
  toDateInputValue,
} from "@/lib/utils/format";
import type { AttendanceStatus, EmploymentStatus } from "@/types/api";
import {
  ATTENDANCE_STATUS_KEYS,
  EMPLOYMENT_STATUS_KEYS,
} from "./dashboard-utils";
import { DashboardSkeleton } from "./dashboard-skeleton";
import { FeatureLockedCard } from "./feature-locked-card";
import { QuickActionsCard } from "./quick-actions-card";
import { RecentNotificationsCard } from "./recent-notifications-card";
import { UpcomingHolidaysCard } from "./upcoming-holidays-card";

const PENDING_LEAVE_PARAMS = { page: 1, limit: 1, status: "PENDING" } as const;

const EMPLOYMENT_BADGE: Record<
  EmploymentStatus,
  "success" | "warning" | "muted" | "danger"
> = {
  ACTIVE: "success",
  ON_LEAVE: "warning",
  INACTIVE: "muted",
  TERMINATED: "danger",
};

const ATTENDANCE_BADGE: Record<
  AttendanceStatus,
  "success" | "warning" | "danger" | "info" | "muted"
> = {
  PRESENT: "success",
  LATE: "warning",
  ABSENT: "danger",
  HALF_DAY: "info",
  ON_LEAVE: "muted",
  HOLIDAY: "info",
};

/** Employee self-service dashboard built only from the authenticated user's live data. */
export function EmployeeDashboard() {
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();
  const {
    overview,
    isLoading: subscriptionLoading,
    error: subscriptionError,
    refetch: refetchSubscription,
    hasFeature,
  } = useSubscription();

  const today = toDateInputValue();
  const attendanceParams = {
    page: 1,
    limit: 10,
    from: today,
    to: today,
    sortOrder: "desc" as const,
  };

  // Roles without `subscription:read` cannot fetch plan features; let the
  // backend authorize those requests and surface FEATURE_NOT_AVAILABLE instead.
  const featuresKnown = overview !== null;
  const featureAllowed = (feature: "core_hr" | "attendance" | "leave") =>
    !featuresKnown || hasFeature(feature);

  const canProfile = can(PERMISSIONS.EMPLOYEE_SELF);
  const canAttendance = can(PERMISSIONS.ATTENDANCE_SELF);
  const canLeave = can(PERMISSIONS.LEAVE_SELF);

  const profileEnabled = canProfile && featureAllowed("core_hr");
  const attendanceEnabled = canAttendance && featureAllowed("attendance");
  const leaveEnabled = canLeave && featureAllowed("leave");

  const profileQuery = useQuery({
    queryKey: queryKeys.employees.me,
    queryFn: getMyEmployee,
    enabled: profileEnabled,
    staleTime: 60_000,
  });

  const attendanceQuery = useQuery({
    queryKey: queryKeys.attendance.me(attendanceParams),
    queryFn: () => getMyAttendance(attendanceParams),
    enabled: attendanceEnabled,
    staleTime: 60_000,
  });

  const balancesQuery = useQuery({
    queryKey: queryKeys.leave.myBalances(undefined),
    queryFn: () => getMyLeaveBalances(),
    enabled: leaveEnabled,
    staleTime: 60_000,
  });

  const pendingLeaveQuery = useQuery({
    queryKey: queryKeys.leave.myRequests(PENDING_LEAVE_PARAMS),
    queryFn: () => getMyLeaveRequests(PENDING_LEAVE_PARAMS),
    enabled: leaveEnabled,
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

  const formatDays = (value: number) =>
    formatNumber(value, locale, { maximumFractionDigits: 1 });

  function renderLocked(title: string) {
    return (
      <FeatureLockedCard
        title={title}
        description={t("employee.lockedDescription")}
        actionLabel={t("employee.lockedAction")}
        actionHref="/settings/subscription"
      />
    );
  }

  function renderProfile() {
    if (!canProfile) {
      return null;
    }
    if (featuresKnown && !hasFeature("core_hr")) {
      return renderLocked(t("employee.profileTitle"));
    }
    const employee = profileQuery.data ?? null;

    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("employee.profileTitle")}</CardTitle>
          <CardDescription className="mt-1">{t("employee.profileDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          {profileQuery.isLoading ? (
            <div
              role="status"
              aria-label={t("employee.loading")}
              className="flex items-center gap-4"
            >
              <Skeleton className="size-12 shrink-0 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-28" />
              </div>
            </div>
          ) : profileQuery.isError ? (
            isFeatureUnavailableError(profileQuery.error) ? (
              renderLocked(t("employee.profileTitle"))
            ) : (
              <ErrorState
                compact
                title={t("employee.errorTitle")}
                description={getErrorMessage(profileQuery.error)}
                onRetry={() => void profileQuery.refetch()}
                retryLabel={tCommon("retry")}
              />
            )
          ) : !employee ? (
            <EmptyState
              compact
              title={t("employee.profileEmptyTitle")}
              description={t("employee.profileEmptyDescription")}
            />
          ) : (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <Avatar name={employee.fullName} size="lg" className="self-start" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-lg font-semibold leading-tight tracking-tight text-foreground">
                    {employee.fullName}
                  </h3>
                  <Badge variant={EMPLOYMENT_BADGE[employee.employmentStatus]} size="sm">
                    {t(EMPLOYMENT_STATUS_KEYS[employee.employmentStatus])}
                  </Badge>
                </div>
                <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-muted-foreground">
                      {t("employee.employeeCode")}
                    </dt>
                    <dd className="mt-0.5 truncate text-sm font-medium text-foreground">
                      {employee.employeeCode}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-muted-foreground">
                      {t("employee.designation")}
                    </dt>
                    <dd className="mt-0.5 truncate text-sm font-medium text-foreground">
                      {employee.designation?.title ?? t("employee.unknown")}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-muted-foreground">
                      {t("employee.department")}
                    </dt>
                    <dd className="mt-0.5 truncate text-sm font-medium text-foreground">
                      {employee.department?.name ?? t("employee.unknown")}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-muted-foreground">
                      {t("employee.joiningDate")}
                    </dt>
                    <dd className="mt-0.5 text-sm font-medium text-foreground">
                      {formatDateOnly(employee.dateOfJoining, locale)}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-muted-foreground">
                      {t("employee.email")}
                    </dt>
                    <dd className="mt-0.5 truncate text-sm font-medium text-foreground">
                      {employee.email || t("employee.notProvided")}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-muted-foreground">
                      {t("employee.phone")}
                    </dt>
                    <dd className="mt-0.5 truncate text-sm font-medium text-foreground">
                      {employee.phone || t("employee.notProvided")}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  function renderAttendance() {
    if (!canAttendance) {
      return null;
    }
    if (featuresKnown && !hasFeature("attendance")) {
      return renderLocked(t("employee.attendanceTitle"));
    }
    const records = attendanceQuery.data?.data ?? [];
    const record = records.find((item) => item.date === today) ?? records[0] ?? null;

    return (
      <Card className="flex min-w-0 flex-col">
        <CardHeader>
          <CardTitle>{t("employee.attendanceTitle")}</CardTitle>
          <CardDescription className="mt-1">
            {t("employee.attendanceDescription", {
              date: formatDateOnly(today, locale),
            })}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex-1">
          {attendanceQuery.isLoading ? (
            <div
              role="status"
              aria-label={t("employee.loading")}
              className="grid gap-3 sm:grid-cols-3"
            >
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="flex flex-col gap-2">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-5 w-24" />
                </div>
              ))}
            </div>
          ) : attendanceQuery.isError ? (
            isFeatureUnavailableError(attendanceQuery.error) ? (
              renderLocked(t("employee.attendanceTitle"))
            ) : (
              <ErrorState
                compact
                title={t("employee.errorTitle")}
                description={getErrorMessage(attendanceQuery.error)}
                onRetry={() => void attendanceQuery.refetch()}
                retryLabel={tCommon("retry")}
              />
            )
          ) : !record ? (
            <EmptyState
              compact
              icon={Clock}
              title={t("employee.emptyAttendanceTitle")}
              description={t("employee.emptyAttendanceDescription")}
            />
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={ATTENDANCE_BADGE[record.status]}>
                  {t(ATTENDANCE_STATUS_KEYS[record.status])}
                </Badge>
              </div>
              <dl className="grid gap-3 sm:grid-cols-3">
                <div className="min-w-0 rounded-lg border border-border bg-surface-secondary/50 p-3">
                  <dt className="text-xs font-medium text-muted-foreground">
                    {t("employee.checkIn")}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground tabular-nums">
                    {record.checkInAt
                      ? formatTime(record.checkInAt, locale)
                      : t("employee.notYet")}
                  </dd>
                </div>
                <div className="min-w-0 rounded-lg border border-border bg-surface-secondary/50 p-3">
                  <dt className="text-xs font-medium text-muted-foreground">
                    {t("employee.checkOut")}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground tabular-nums">
                    {record.checkOutAt
                      ? formatTime(record.checkOutAt, locale)
                      : t("employee.notYet")}
                  </dd>
                </div>
                <div className="min-w-0 rounded-lg border border-border bg-surface-secondary/50 p-3">
                  <dt className="text-xs font-medium text-muted-foreground">
                    {t("employee.worked")}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground tabular-nums">
                    {record.workedMinutes !== null
                      ? formatMinutes(record.workedMinutes)
                      : t("employee.notYet")}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  function renderLeaveBalances() {
    if (!canLeave) {
      return null;
    }
    if (featuresKnown && !hasFeature("leave")) {
      return renderLocked(t("employee.leaveBalancesTitle"));
    }
    const balances = balancesQuery.data?.data ?? [];
    const totalRemaining = balances.reduce(
      (sum, balance) => sum + (balance.remainingDays ?? 0),
      0,
    );
    const totalAllocated = balances.reduce(
      (sum, balance) => sum + (balance.allocatedDays ?? 0),
      0,
    );
    const totalUsed = balances.reduce(
      (sum, balance) => sum + (balance.usedDays ?? 0),
      0,
    );

    return (
      <Card className="flex min-w-0 flex-col">
        <CardHeader>
          <CardTitle>{t("employee.leaveBalancesTitle")}</CardTitle>
          <CardDescription className="mt-1">
            {t("employee.leaveBalancesDescription")}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex-1">
          {balancesQuery.isLoading ? (
            <div
              role="status"
              aria-label={t("employee.loading")}
              className="flex flex-col gap-3"
            >
              <div className="grid grid-cols-2 gap-3">
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
              </div>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : balancesQuery.isError ? (
            isFeatureUnavailableError(balancesQuery.error) ? (
              renderLocked(t("employee.leaveBalancesTitle"))
            ) : (
              <ErrorState
                compact
                title={t("employee.errorTitle")}
                description={getErrorMessage(balancesQuery.error)}
                onRetry={() => void balancesQuery.refetch()}
                retryLabel={tCommon("retry")}
              />
            )
          ) : balances.length === 0 ? (
            <EmptyState
              compact
              icon={CalendarDays}
              title={t("employee.emptyBalancesTitle")}
              description={t("employee.emptyBalancesDescription")}
            />
          ) : (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="min-w-0 rounded-lg border border-border bg-surface-secondary/50 p-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    {t("employee.totalRemaining")}
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold leading-none tracking-tight text-foreground tabular-nums">
                    {formatDays(totalRemaining)}
                  </p>
                </div>
                <div className="min-w-0 rounded-lg border border-border bg-surface-secondary/50 p-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    {t("employee.totalAllocated")}
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold leading-none tracking-tight text-foreground tabular-nums">
                    {formatDays(totalAllocated)}
                  </p>
                </div>
              </div>
              <ul className="flex flex-col divide-y divide-border">
                {balances.map((balance) => (
                  <li
                    key={balance.id}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {balance.leaveType.name}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {t("employee.leaveRemaining", {
                          remaining: formatDays(balance.remainingDays),
                          allocated: formatDays(balance.allocatedDays),
                        })}
                      </p>
                    </div>
                    <Badge variant="muted" size="sm" className="shrink-0">
                      {t("employee.leaveUsed", {
                        used: formatDays(balance.usedDays),
                      })}
                    </Badge>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">
                {t("employee.totalUsed", { used: formatDays(totalUsed) })}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  function renderPendingLeave() {
    if (!canLeave || (featuresKnown && !hasFeature("leave"))) {
      return null;
    }
    if (pendingLeaveQuery.isError && isFeatureUnavailableError(pendingLeaveQuery.error)) {
      return renderLocked(t("employee.pendingLeaveTitle"));
    }
    const pendingCount = pendingLeaveQuery.data?.meta.total ?? null;

    return (
      <Card className="flex min-w-0 flex-col">
        <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
          <div className="min-w-0">
            <CardTitle>{t("employee.pendingLeaveTitle")}</CardTitle>
            <CardDescription className="mt-1">
              {t("employee.pendingLeaveDescription")}
            </CardDescription>
          </div>
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link href="/leave">{t("employee.openLeave")}</Link>
          </Button>
        </CardHeader>
        <CardContent className="flex-1">
          {pendingLeaveQuery.isLoading ? (
            <Skeleton
              className="h-8 w-24"
              aria-label={t("employee.loading")}
            />
          ) : pendingLeaveQuery.isError ? (
            <ErrorState
              compact
              title={t("employee.errorTitle")}
              description={getErrorMessage(pendingLeaveQuery.error)}
              onRetry={() => void pendingLeaveQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          ) : pendingCount === null ? (
            <p className="text-sm font-medium text-muted-foreground">
              {t("kpis.unavailable")}
            </p>
          ) : (
            <div>
              <p className="font-display text-3xl font-bold leading-none tracking-tight text-foreground tabular-nums">
                {formatNumber(pendingCount, locale)}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {t("employee.pendingLeaveHint")}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {renderProfile()}

      <div className="grid gap-4 lg:grid-cols-2">
        {renderAttendance()}
        {renderLeaveBalances()}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <RecentNotificationsCard className="min-w-0" />
        {renderPendingLeave()}
        <UpcomingHolidaysCard fromDate={today} className="min-w-0" />
        <QuickActionsCard className="min-w-0" />
      </div>
    </div>
  );
}
