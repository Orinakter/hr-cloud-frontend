"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Clock, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { StatCard } from "@/components/shared/stat-card";
import { getAttendanceSummary } from "@/lib/api/attendance";
import { getEmployees } from "@/lib/api/employees";
import { getLeaveRequests } from "@/lib/api/leave";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatNumber, toDateInputValue } from "@/lib/utils/format";
import { AdvancedAnalyticsSection } from "./advanced-analytics-section";
import { FeatureLockedCard } from "./feature-locked-card";
import { PendingApprovalsCard } from "./pending-approvals-card";
import { QuickActionsCard } from "./quick-actions-card";
import { RecentNotificationsCard } from "./recent-notifications-card";
import { UpcomingHolidaysCard } from "./upcoming-holidays-card";

const EMPLOYEE_SNAPSHOT_PARAMS = { page: 1, limit: 1 } as const;
const PENDING_LEAVE_PARAMS = { page: 1, limit: 1, status: "PENDING" } as const;

/**
 * Fallback company dashboard built only from live module endpoints when the
 * plan does not include `basic_reports` (or the analytics endpoint reports the
 * feature as unavailable). Each query is gated by both feature and permission.
 */
export function CoreSnapshotDashboard() {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const { can } = useAuth();
  const { overview, hasFeature } = useSubscription();

  const today = toDateInputValue();
  const attendanceParams = { from: today, to: today };

  const canReadEmployees = can(PERMISSIONS.EMPLOYEE_READ);
  const canReadAttendance = can(PERMISSIONS.ATTENDANCE_READ);
  const canReadLeave = can(PERMISSIONS.LEAVE_READ);

  // Roles without `subscription:read` cannot fetch plan features; let the
  // backend authorize those requests and surface FEATURE_NOT_AVAILABLE instead.
  const featuresKnown = overview !== null;
  const featureAllowed = (feature: "core_hr" | "attendance" | "leave") =>
    !featuresKnown || hasFeature(feature);
  const hasCoreHr = featureAllowed("core_hr");
  const hasAttendance = featureAllowed("attendance");
  const hasLeave = featureAllowed("leave");

  const employeesEnabled = canReadEmployees && hasCoreHr;
  const attendanceEnabled = canReadAttendance && hasAttendance;
  const leaveEnabled = canReadLeave && hasLeave;

  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list(EMPLOYEE_SNAPSHOT_PARAMS),
    queryFn: () => getEmployees(EMPLOYEE_SNAPSHOT_PARAMS),
    enabled: employeesEnabled,
    staleTime: 60_000,
  });

  const attendanceQuery = useQuery({
    queryKey: queryKeys.attendance.summary(attendanceParams),
    queryFn: () => getAttendanceSummary(attendanceParams),
    enabled: attendanceEnabled,
    staleTime: 60_000,
  });

  const leaveQuery = useQuery({
    queryKey: queryKeys.leave.requests(PENDING_LEAVE_PARAMS),
    queryFn: () => getLeaveRequests(PENDING_LEAVE_PARAMS),
    enabled: leaveEnabled,
    staleTime: 60_000,
  });

  const unavailable = t("kpis.unavailable");
  const employeeTotal = employeesQuery.data?.meta.total ?? null;
  const attendanceTotals = attendanceQuery.data?.totals ?? null;
  const pendingLeaveTotal = leaveQuery.data?.meta.total ?? null;

  const employeesReady = employeesEnabled && !employeesQuery.isError;
  const attendanceReady = attendanceEnabled && !attendanceQuery.isError;
  const leaveReady = leaveEnabled && !leaveQuery.isError;

  return (
    <div className="flex flex-col gap-6">
      <FeatureLockedCard
        title={t("upgrade.title")}
        description={t("upgrade.description")}
        actionLabel={t("upgrade.action")}
        actionHref="/settings/subscription"
      />

      <div className="flex flex-col gap-1">
        <h2 className="font-display text-lg font-semibold tracking-tight text-foreground">
          {t("company.coreTitle")}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t("company.coreDescription")}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label={t("core.employees")}
          value={
            employeesReady && employeeTotal !== null
              ? formatNumber(employeeTotal, locale)
              : unavailable
          }
          hint={employeesReady && employeeTotal !== null ? t("core.employeesHint") : undefined}
          icon={Users}
          tone="primary"
          isLoading={employeesEnabled && employeesQuery.isLoading}
        />
        <StatCard
          label={t("core.attendancePresent")}
          value={
            attendanceReady && attendanceTotals
              ? formatNumber(attendanceTotals.present, locale)
              : unavailable
          }
          hint={
            attendanceReady && attendanceTotals
              ? t("core.attendanceHint", {
                  present: formatNumber(attendanceTotals.present, locale),
                  absent: formatNumber(attendanceTotals.absent, locale),
                })
              : undefined
          }
          icon={Clock}
          tone="teal"
          isLoading={attendanceEnabled && attendanceQuery.isLoading}
        />
        <StatCard
          label={t("core.pendingLeave")}
          value={
            leaveReady && pendingLeaveTotal !== null
              ? formatNumber(pendingLeaveTotal, locale)
              : unavailable
          }
          hint={
            leaveReady && pendingLeaveTotal !== null ? t("core.pendingLeaveHint") : undefined
          }
          icon={CalendarDays}
          tone="warning"
          isLoading={leaveEnabled && leaveQuery.isLoading}
        />
      </div>

      <AdvancedAnalyticsSection />

      <div className="grid gap-4 lg:grid-cols-2">
        <RecentNotificationsCard className="min-w-0" />
        <UpcomingHolidaysCard fromDate={today} className="min-w-0" />
        <PendingApprovalsCard
          pendingLeaveRequests={leaveReady ? pendingLeaveTotal : null}
          pendingLeaveLoading={leaveEnabled && leaveQuery.isLoading}
          performance={null}
          className="min-w-0"
        />
        <QuickActionsCard className="min-w-0" />
      </div>
    </div>
  );
}
