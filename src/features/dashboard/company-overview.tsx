"use client";

import {
  Briefcase,
  CalendarDays,
  CalendarOff,
  Clock,
  Target,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CategoryDonutChart, type DonutDatum } from "@/components/charts/category-donut-chart";
import { CHART_COLORS } from "@/components/charts/chart-theme";
import { StatCard } from "@/components/shared/stat-card";
import { formatCents, formatDateOnly, formatNumber, formatRate } from "@/lib/utils/format";
import type { AttendanceStatus, DashboardMetrics, EmploymentStatus } from "@/types/api";
import { ATTENDANCE_STATUS_KEYS, EMPLOYMENT_STATUS_KEYS } from "./dashboard-utils";

const EMPLOYMENT_STATUS_ORDER: readonly EmploymentStatus[] = [
  "ACTIVE",
  "ON_LEAVE",
  "INACTIVE",
  "TERMINATED",
];

const ATTENDANCE_STATUS_ORDER: readonly AttendanceStatus[] = [
  "PRESENT",
  "LATE",
  "ABSENT",
  "HALF_DAY",
  "ON_LEAVE",
  "HOLIDAY",
];

const ATTENDANCE_COUNTS: Record<AttendanceStatus, keyof DashboardMetrics["attendanceToday"]> = {
  PRESENT: "present",
  LATE: "late",
  ABSENT: "absent",
  HALF_DAY: "halfDay",
  ON_LEAVE: "onLeave",
  HOLIDAY: "holiday",
};

export function CompanyOverview({ metrics }: { metrics: DashboardMetrics }) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const { headcount, attendanceToday, payrollCurrentMonth, performance } = metrics;
  const unavailable = t("kpis.unavailable");

  const payroll = payrollCurrentMonth;
  const payrollHint = payroll
    ? t("kpis.payrollHint", { count: formatNumber(payroll.employeeCount, locale) })
    : t("kpis.payrollUnavailableHint");
  const recruitmentAvailable = metrics.openJobOpenings !== null;
  const recruitmentHint = recruitmentAvailable
    ? metrics.totalApplicants !== null
      ? t("kpis.openJobsHint", {
          applicants: formatNumber(metrics.totalApplicants, locale),
        })
      : t("kpis.openJobsUnavailableHint")
    : t("kpis.openJobsUnavailableHint");
  const performanceHint = performance
    ? t("kpis.pendingReviewsHint", { goals: formatNumber(performance.activeGoals, locale) })
    : t("kpis.performanceUnavailableHint");

  const workforceItems: DonutDatum[] = EMPLOYMENT_STATUS_ORDER.map((status) => ({
    key: status,
    label: t(EMPLOYMENT_STATUS_KEYS[status]),
    value: headcount.byStatus[status] ?? 0,
    color: {
      ACTIVE: CHART_COLORS.primary,
      ON_LEAVE: CHART_COLORS.amber,
      INACTIVE: CHART_COLORS.indigo,
      TERMINATED: CHART_COLORS.pink,
    }[status],
  }));

  const attendanceItems: DonutDatum[] = ATTENDANCE_STATUS_ORDER.map((status) => ({
    key: status,
    label: t(ATTENDANCE_STATUS_KEYS[status]),
    value: Number(attendanceToday[ATTENDANCE_COUNTS[status]] ?? 0),
    color: {
      PRESENT: CHART_COLORS.primary,
      LATE: CHART_COLORS.amber,
      ABSENT: CHART_COLORS.pink,
      HALF_DAY: CHART_COLORS.indigo,
      ON_LEAVE: CHART_COLORS.violet,
      HOLIDAY: CHART_COLORS.sky,
    }[status],
  }));

  function breakdownSummary(items: readonly DonutDatum[]): string {
    const separator = t("charts.listSeparator");
    return items
      .filter((item) => item.value > 0)
      .map((item) =>
        t("charts.breakdownItem", {
          label: item.label,
          value: formatNumber(item.value, locale),
        }),
      )
      .join(separator);
  }

  const workforceSummary = t("charts.summaryWorkforce", {
    total: formatNumber(headcount.totalEmployees, locale),
    breakdown: breakdownSummary(workforceItems),
  });
  const attendanceSummary = t("charts.summaryAttendance", {
    total: formatNumber(attendanceToday.records, locale),
    breakdown: breakdownSummary(attendanceItems),
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t("kpis.totalEmployees")}
          value={formatNumber(headcount.totalEmployees, locale)}
          hint={t("kpis.totalEmployeesHint", {
            newHires: formatNumber(headcount.newHiresThisMonth, locale),
            exits: formatNumber(headcount.exitsThisMonth, locale),
          })}
          icon={Users}
          tone="primary"
        />
        <StatCard
          label={t("kpis.activeToday")}
          value={formatNumber(headcount.activeOnDate, locale)}
          hint={t("kpis.activeTodayHint", { date: formatDateOnly(metrics.asOf, locale) })}
          icon={UserRound}
          tone="teal"
        />
        <StatCard
          label={t("kpis.attendanceRate")}
          value={formatRate(attendanceToday.attendanceRate, locale)}
          hint={t("kpis.attendanceRateHint", {
            present: formatNumber(attendanceToday.present, locale),
            absent: formatNumber(attendanceToday.absent, locale),
            scheduled: formatNumber(attendanceToday.scheduledRecords, locale),
          })}
          icon={Clock}
          tone="info"
        />
        <StatCard
          label={t("kpis.pendingLeave")}
          value={formatNumber(metrics.pendingLeaveRequests, locale)}
          hint={t("kpis.pendingLeaveHint")}
          icon={CalendarDays}
          tone="warning"
        />
        <StatCard
          label={t("kpis.absentToday")}
          value={formatNumber(attendanceToday.absent, locale)}
          hint={t("kpis.absentTodayHint", {
            rate: formatRate(attendanceToday.absenceRate, locale),
          })}
          icon={CalendarOff}
          tone="danger"
        />
        <StatCard
          label={t("kpis.payroll")}
          value={payroll ? formatCents(payroll.netCents, payroll.currency, locale) : unavailable}
          hint={payrollHint}
          icon={Wallet}
          tone="violet"
        />
        <StatCard
          label={t("kpis.openJobs")}
          value={recruitmentAvailable ? formatNumber(metrics.openJobOpenings, locale) : unavailable}
          hint={recruitmentHint}
          icon={Briefcase}
          tone="navy"
        />
        <StatCard
          label={t("kpis.pendingReviews")}
          value={
            performance ? formatNumber(performance.pendingReviews, locale) : unavailable
          }
          hint={performanceHint}
          icon={Target}
          tone="success"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <CategoryDonutChart
          title={t("charts.workforceDonutTitle")}
          description={t("charts.workforceDonutDescription")}
          items={workforceItems}
          totalValue={formatNumber(headcount.totalEmployees, locale)}
          totalLabel={t("charts.workforceTotalLabel")}
          summary={workforceSummary}
          emptyTitle={t("charts.emptyWorkforceTitle")}
          emptyDescription={t("charts.emptyWorkforceDescription")}
          emptyIcon={Users}
          labelHeader={t("charts.columnStatus")}
          valueHeader={t("charts.columnValue")}
          locale={locale}
        />
        <CategoryDonutChart
          title={t("charts.attendanceDonutTitle")}
          description={t("charts.attendanceDonutDescription")}
          items={attendanceItems}
          totalValue={formatNumber(attendanceToday.records, locale)}
          totalLabel={t("charts.attendanceTotalLabel")}
          summary={attendanceSummary}
          emptyTitle={t("charts.emptyAttendanceTitle")}
          emptyDescription={t("charts.emptyAttendanceDescription")}
          emptyIcon={Clock}
          labelHeader={t("charts.columnStatus")}
          valueHeader={t("charts.columnValue")}
          locale={locale}
        />
      </div>
    </div>
  );
}
