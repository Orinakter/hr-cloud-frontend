"use client";

import { useQuery } from "@tanstack/react-query";
import { Building2, LockKeyhole, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CategoryDonutChart } from "@/components/charts/category-donut-chart";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import { getAllDepartments } from "@/features/organization/organization-api";
import { resolveOrganizationError } from "@/features/organization/organization-errors";
import {
  departmentHeadcountShare,
  sortDepartmentsByHeadcount,
  summarizeDepartments,
} from "@/features/organization/organization-utils";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatNumber, formatRate } from "@/lib/utils/format";

export function OrganizationHeadcountCard() {
  const t = useTranslations("organization");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();
  const { overview, hasFeature } = useSubscription();

  const canReadDepartments = can(PERMISSIONS.DEPARTMENT_READ);
  const featureBlocked = overview !== null && !hasFeature("core_hr");

  const departmentsQuery = useQuery({
    queryKey: queryKeys.departments.headcount,
    queryFn: getAllDepartments,
    enabled: canReadDepartments && !featureBlocked,
    retry: false,
  });

  if (!canReadDepartments) {
    return (
      <Card>
        <EmptyState
          compact
          icon={LockKeyhole}
          title={t("headcount.noAccessTitle")}
          description={t("headcount.noAccessDescription")}
        />
      </Card>
    );
  }

  if (featureBlocked) {
    return (
      <FeatureLockedCard
        title={t("headcount.lockedTitle")}
        description={t("headcount.lockedDescription")}
        actionLabel={t("headcount.lockedAction")}
        actionHref="/settings/subscription"
      />
    );
  }

  if (departmentsQuery.isLoading) {
    return (
      <div role="status" aria-live="polite" className="flex flex-col gap-4">
        <span className="sr-only">{t("headcount.loading")}</span>
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  }

  if (departmentsQuery.isError) {
    if (isFeatureUnavailableError(departmentsQuery.error)) {
      return (
        <FeatureLockedCard
          title={t("headcount.lockedTitle")}
          description={t("headcount.lockedDescription")}
          actionLabel={t("headcount.lockedAction")}
          actionHref="/settings/subscription"
        />
      );
    }
    if (isForbiddenError(departmentsQuery.error)) {
      return (
        <Card>
          <EmptyState
            compact
            icon={LockKeyhole}
            title={t("headcount.noAccessTitle")}
            description={t("headcount.noAccessDescription")}
          />
        </Card>
      );
    }
    return (
      <Card>
        <ErrorState
          title={t("headcount.errorTitle")}
          description={resolveOrganizationError(departmentsQuery.error, t)}
          onRetry={() => void departmentsQuery.refetch()}
          retryLabel={tCommon("retry")}
        />
      </Card>
    );
  }

  const departments = departmentsQuery.data ?? [];

  if (departments.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("headcount.title")}</CardTitle>
          <CardDescription>{t("headcount.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <EmptyState
            compact
            icon={Building2}
            title={t("headcount.chart.emptyTitle")}
            description={t("headcount.chart.emptyDescription")}
          />
        </CardContent>
      </Card>
    );
  }

  const summary = summarizeDepartments(departments);
  const sorted = sortDepartmentsByHeadcount(departments);
  const largestHint =
    summary.largestDepartment && summary.largestDepartment.employeeCount > 0
      ? t("headcount.stats.largestHint", {
          count: formatNumber(summary.largestDepartment.employeeCount, locale),
        })
      : undefined;

  return (
    <section aria-labelledby="organization-headcount-heading" className="flex flex-col gap-4">
      <div>
        <h2
          id="organization-headcount-heading"
          className="font-display text-lg font-bold tracking-tight text-foreground"
        >
          {t("headcount.title")}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {t("headcount.description")}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label={t("headcount.stats.departments")}
          value={formatNumber(summary.departmentCount, locale)}
          hint={t("headcount.stats.departmentsHint")}
          icon={Building2}
          tone="navy"
        />
        <StatCard
          label={t("headcount.stats.assigned")}
          value={formatNumber(summary.assignedEmployees, locale)}
          hint={t("headcount.stats.assignedHint")}
          icon={Users}
          tone="primary"
        />
        <StatCard
          label={t("headcount.stats.largest")}
          value={summary.largestDepartment ? summary.largestDepartment.name : t("headcount.stats.largestEmpty")}
          hint={largestHint}
          icon={Users}
          tone="teal"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <CategoryDonutChart
          title={t("headcount.chart.title")}
          description={t("headcount.chart.description")}
          items={departments.map((department) => ({
            key: department.id,
            label: department.name,
            value: department.employeeCount,
          }))}
          totalValue={formatNumber(summary.assignedEmployees, locale)}
          totalLabel={t("headcount.chart.totalLabel")}
          summary={t("headcount.chart.summary", {
            departments: formatNumber(summary.departmentCount, locale),
            employees: formatNumber(summary.assignedEmployees, locale),
          })}
          emptyTitle={t("headcount.chart.emptyTitle")}
          emptyDescription={t("headcount.chart.emptyDescription")}
          emptyIcon={Building2}
          labelHeader={t("headcount.chart.department")}
          valueHeader={t("headcount.chart.employees")}
          locale={locale}
        />

        <Card>
          <CardHeader>
            <CardTitle>{t("headcount.list.title")}</CardTitle>
            <CardDescription>{t("headcount.list.description")}</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-4">
              {sorted.map((department) => {
                const share = departmentHeadcountShare(
                  department.employeeCount,
                  summary.assignedEmployees,
                );
                const managerName = department.manager
                  ? `${department.manager.firstName} ${department.manager.lastName}`.trim()
                  : null;
                const shareLabel = t("headcount.list.shareLabel", {
                  percent: formatRate(share, locale),
                });
                return (
                  <li key={department.id} className="flex flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {department.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {t("headcount.list.managerLabel")}:{" "}
                          {managerName ?? t("headcount.list.noManager")}
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                        {formatNumber(department.employeeCount, locale)}
                      </p>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`${department.name} — ${shareLabel}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(share)}
                      className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"
                    >
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${share}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">{shareLabel}</p>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
