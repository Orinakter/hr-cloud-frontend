"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  CalendarRange,
  Clock,
  Download,
  UserRoundCheck,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CategoryDonutChart } from "@/components/charts/category-donut-chart";
import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import { getLeaveReport } from "@/lib/api/analytics";
import { getDepartments } from "@/lib/api/departments";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import {
  formatDateOnly,
  formatNumber,
  formatRate,
} from "@/lib/utils/format";
import type { LeaveAnalytics } from "@/types/api";
import {
  REPORT_ALL_VALUE,
  REPORT_LEAVE_STATUS_KEYS,
  REPORT_LEAVE_STATUS_ORDER,
  REPORT_MAX_RANGE_DAYS,
  REPORT_RANGE_ERROR_KEYS,
  REPORTS_DEPARTMENT_OPTIONS_QUERY,
  buildLeaveReportQuery,
  buildReportYearOptions,
  defaultReportsRange,
  getLeaveStatusCount,
  validateReportRange,
} from "./reports-config";
import { buildLeaveCsvRows, downloadCsv } from "./reports-csv";
import { resolveReportError } from "./reports-errors";
import {
  ReportFilterActions,
  ReportRangeFields,
  ReportSelectField,
} from "./reports-filter-fields";
import {
  ReportsEmptyCard,
  ReportsErrorCard,
  ReportsForbiddenCard,
  ReportsLoadingCard,
  ReportsSectionHeading,
} from "./reports-states";
import { ReportsTableCard } from "./reports-table-card";

type UtilizationRow = LeaveAnalytics["utilization"][number];
type DepartmentRow = LeaveAnalytics["byDepartment"][number];

export function LeaveReportSection() {
  const t = useTranslations("reports");
  const locale = useLocale();
  const { can } = useAuth();
  const { overview, hasFeature, isLoading: subscriptionLoading } =
    useSubscription();

  const canReadDepartments = can(PERMISSIONS.DEPARTMENT_READ);
  const moduleAllowed = overview === null || hasFeature("leave");

  const [initialRange] = useState(() => defaultReportsRange());
  const [initialYear] = useState(() => new Date().getFullYear());
  const [draftFrom, setDraftFrom] = useState(initialRange.from);
  const [draftTo, setDraftTo] = useState(initialRange.to);
  const [draftYear, setDraftYear] = useState(String(initialYear));
  const [draftDepartmentId, setDraftDepartmentId] = useState("");
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [appliedFilters, setAppliedFilters] = useState(() =>
    buildLeaveReportQuery({
      from: initialRange.from,
      to: initialRange.to,
      year: initialYear,
      departmentId: "",
    }),
  );

  const yearOptions = useMemo(
    () =>
      buildReportYearOptions().map((year) => ({
        value: String(year),
        label: formatNumber(year, locale, { useGrouping: false }),
      })),
    [locale],
  );

  const departmentsQuery = useQuery({
    queryKey: queryKeys.departments.list(REPORTS_DEPARTMENT_OPTIONS_QUERY),
    queryFn: () => getDepartments({ ...REPORTS_DEPARTMENT_OPTIONS_QUERY }),
    enabled:
      canReadDepartments &&
      moduleAllowed &&
      !(subscriptionLoading && !overview),
    retry: false,
    staleTime: 5 * 60_000,
  });

  const query = useQuery({
    queryKey: queryKeys.reports.leave(appliedFilters),
    queryFn: () => getLeaveReport(appliedFilters),
    enabled: moduleAllowed && !(subscriptionLoading && !overview),
    retry: false,
    staleTime: 60_000,
  });

  const departments = departmentsQuery.data?.data ?? [];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = validateReportRange(draftFrom, draftTo);
    if (error) {
      setRangeError(
        t(REPORT_RANGE_ERROR_KEYS[error], { days: REPORT_MAX_RANGE_DAYS }),
      );
      return;
    }
    setRangeError(null);
    setAppliedFilters(
      buildLeaveReportQuery({
        from: draftFrom,
        to: draftTo,
        year: Number(draftYear),
        departmentId: draftDepartmentId,
      }),
    );
  }

  function handleReset() {
    const nextRange = defaultReportsRange();
    const nextYear = new Date().getFullYear();
    setDraftFrom(nextRange.from);
    setDraftTo(nextRange.to);
    setDraftYear(String(nextYear));
    setDraftDepartmentId("");
    setRangeError(null);
    setAppliedFilters(
      buildLeaveReportQuery({
        from: nextRange.from,
        to: nextRange.to,
        year: nextYear,
        departmentId: "",
      }),
    );
  }

  function handleExport(data: LeaveAnalytics) {
    const rows = buildLeaveCsvRows(
      data,
      {
        scope: t("leave.export.scope"),
        name: t("leave.export.name"),
        requests: t("leave.export.requests"),
        days: t("leave.export.days"),
        allocatedDays: t("leave.export.allocatedDays"),
        usedDays: t("leave.export.usedDays"),
        remainingDays: t("leave.export.remainingDays"),
        utilizationRate: t("leave.export.utilizationRate"),
        summary: t("leave.export.summary"),
        totalRequests: t("leave.export.totalRequests"),
        totalDays: t("leave.export.totalDays"),
        status: t("leave.export.status"),
        utilization: t("leave.export.utilization"),
        department: t("leave.export.department"),
      },
      {
        locale,
        statusLabel: (status) => t(REPORT_LEAVE_STATUS_KEYS[status]),
      },
    );
    downloadCsv(`leave-report-${data.from}-to-${data.to}.csv`, rows);
  }

  const departmentOptions = [
    { value: REPORT_ALL_VALUE, label: t("filters.allDepartments") },
    ...departments.map((department) => ({
      value: department.id,
      label: department.name,
    })),
  ];

  const hasData = Boolean(
    query.data &&
      (query.data.requests.total > 0 ||
        query.data.utilization.length > 0 ||
        query.data.byDepartment.length > 0),
  );

  const exportButton = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => {
        if (query.data) {
          handleExport(query.data);
        }
      }}
      disabled={!moduleAllowed || !hasData || query.isLoading || query.isError}
    >
      <Download aria-hidden="true" />
      {t("export.button")}
    </Button>
  );

  let content;

  if (!moduleAllowed) {
    content = (
      <FeatureLockedCard
        title={t("leave.lockedTitle")}
        description={t("leave.lockedDescription")}
        actionLabel={t("lockedAction")}
        actionHref="/settings/subscription"
      />
    );
  } else if (query.isLoading) {
    content = <ReportsLoadingCard loadingLabel={t("loading")} />;
  } else if (query.isError) {
    if (isFeatureUnavailableError(query.error)) {
      content = (
        <FeatureLockedCard
          title={t("leave.lockedTitle")}
          description={t("leave.lockedDescription")}
          actionLabel={t("lockedAction")}
          actionHref="/settings/subscription"
        />
      );
    } else if (isForbiddenError(query.error)) {
      content = <ReportsForbiddenCard />;
    } else {
      content = (
        <ReportsErrorCard
          description={resolveReportError(query.error, t)}
          onRetry={() => void query.refetch()}
        />
      );
    }
  } else if (query.data) {
    const data = query.data;
    const from = formatDateOnly(data.from, locale);
    const to = formatDateOnly(data.to, locale);
    const yearLabel = formatNumber(data.year, locale, { useGrouping: false });
    const empty =
      data.requests.total === 0 &&
      data.utilization.length === 0 &&
      data.byDepartment.length === 0;

    if (empty) {
      content = (
        <ReportsEmptyCard
          icon={CalendarDays}
          title={t("leave.emptyTitle")}
          description={t("leave.emptyDescription", { from, to })}
        />
      );
    } else {
      const formatDays = (value: number) =>
        formatNumber(value, locale, { maximumFractionDigits: 2 });
      const statusItems = REPORT_LEAVE_STATUS_ORDER.map((status) => ({
        key: status,
        label: t(REPORT_LEAVE_STATUS_KEYS[status]),
        value: getLeaveStatusCount(data.requests, status),
      }));
      const utilizationData = data.utilization.map((entry) => ({
        leaveType: entry.leaveTypeName,
        usedDays: entry.usedDays,
        remainingDays: entry.remainingDays,
      }));
      const totalUsed = data.utilization.reduce(
        (total, entry) => total + entry.usedDays,
        0,
      );
      const totalRemaining = data.utilization.reduce(
        (total, entry) => total + entry.remainingDays,
        0,
      );
      const totalAllocated = data.utilization.reduce(
        (total, entry) => total + entry.allocatedDays,
        0,
      );
      const departmentData = data.byDepartment.map((entry) => ({
        department: entry.departmentName,
        requests: entry.requests,
        approvedDays: entry.approvedDays,
      }));
      const totalDepartmentRequests = data.byDepartment.reduce(
        (total, entry) => total + entry.requests,
        0,
      );
      const totalDepartmentDays = data.byDepartment.reduce(
        (total, entry) => total + entry.approvedDays,
        0,
      );

      const utilizationColumns: DataTableColumn<UtilizationRow>[] = [
        {
          id: "leaveType",
          header: t("leave.columns.leaveType"),
          cell: (row) => (
            <span className="font-medium text-foreground">
              {row.leaveTypeName}
            </span>
          ),
        },
        {
          id: "allocatedDays",
          header: t("leave.columns.allocatedDays"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          hideOnMobile: true,
          cell: (row) => formatDays(row.allocatedDays),
        },
        {
          id: "usedDays",
          header: t("leave.columns.usedDays"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          cell: (row) => formatDays(row.usedDays),
        },
        {
          id: "remainingDays",
          header: t("leave.columns.remainingDays"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          cell: (row) => formatDays(row.remainingDays),
        },
        {
          id: "utilizationRate",
          header: t("leave.columns.utilizationRate"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          cell: (row) => formatRate(row.utilizationRate, locale),
        },
        {
          id: "approvedDays",
          header: t("leave.columns.approvedDays"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          hideOnMobile: true,
          cell: (row) => formatDays(row.approvedDays),
        },
        {
          id: "requests",
          header: t("leave.columns.requests"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          hideOnMobile: true,
          cell: (row) => formatNumber(row.requests, locale),
        },
      ];

      const departmentColumns: DataTableColumn<DepartmentRow>[] = [
        {
          id: "department",
          header: t("leave.columns.department"),
          cell: (row) => (
            <span className="font-medium text-foreground">
              {row.departmentName}
            </span>
          ),
        },
        {
          id: "requests",
          header: t("leave.columns.requests"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          cell: (row) => formatNumber(row.requests, locale),
        },
        {
          id: "approvedDays",
          header: t("leave.columns.approvedDays"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          cell: (row) => formatDays(row.approvedDays),
        },
      ];

      const tableEmptyState = (
        <EmptyState
          compact
          icon={CalendarDays}
          title={t("leave.tableEmptyTitle")}
          description={t("leave.tableEmptyDescription")}
        />
      );

      content = (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={t("leave.cards.total")}
              value={formatNumber(data.requests.total, locale)}
              icon={CalendarDays}
              tone="primary"
            />
            <StatCard
              label={t("leave.cards.approved")}
              value={formatNumber(data.requests.approved, locale)}
              icon={UserRoundCheck}
              tone="success"
            />
            <StatCard
              label={t("leave.cards.pending")}
              value={formatNumber(data.requests.pending, locale)}
              icon={Clock}
              tone="warning"
            />
            <StatCard
              label={t("leave.cards.totalDays")}
              value={formatDays(data.requests.totalDays)}
              icon={CalendarRange}
              tone="teal"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <CategoryDonutChart
              title={t("leave.statusTitle")}
              description={t("leave.statusDescription", { from, to })}
              items={statusItems}
              totalValue={formatNumber(data.requests.total, locale)}
              totalLabel={t("leave.statusTotalLabel")}
              summary={t("leave.statusSummary", {
                total: formatNumber(data.requests.total, locale),
                approved: formatNumber(data.requests.approved, locale),
                pending: formatNumber(data.requests.pending, locale),
                rejected: formatNumber(data.requests.rejected, locale),
                cancelled: formatNumber(data.requests.cancelled, locale),
              })}
              emptyTitle={t("leave.statusEmptyTitle")}
              emptyDescription={t("leave.statusEmptyDescription")}
              emptyIcon={CalendarDays}
              labelHeader={t("leave.columns.status")}
              valueHeader={t("leave.columns.requests")}
              locale={locale}
            />

            <HorizontalBarChart
              title={t("leave.utilizationTitle")}
              description={t("leave.utilizationDescription", {
                year: yearLabel,
              })}
              data={utilizationData}
              categoryKey="leaveType"
              series={[
                {
                  key: "usedDays",
                  label: t("leave.utilizationSeries.usedDays"),
                  formatValue: formatDays,
                },
                {
                  key: "remainingDays",
                  label: t("leave.utilizationSeries.remainingDays"),
                  formatValue: formatDays,
                },
              ]}
              locale={locale}
              emptyTitle={t("leave.utilizationEmptyTitle")}
              emptyDescription={t("leave.utilizationEmptyDescription", {
                year: yearLabel,
              })}
              emptyIcon={CalendarRange}
              summary={t("leave.utilizationSummary", {
                types: formatNumber(data.utilization.length, locale),
                used: formatDays(totalUsed),
                remaining: formatDays(totalRemaining),
                allocated: formatDays(totalAllocated),
              })}
              columns={[
                t("leave.columns.leaveType"),
                t("leave.columns.usedDays"),
                t("leave.columns.remainingDays"),
              ]}
              rows={data.utilization.map((entry) => [
                entry.leaveTypeName,
                formatDays(entry.usedDays),
                formatDays(entry.remainingDays),
              ])}
              tableCaption={t("leave.utilizationTitle")}
              defaultFormatValue={formatDays}
              valueAxisFormatter={(value) =>
                formatNumber(value, locale, { maximumFractionDigits: 1 })
              }
            />
          </div>

          <HorizontalBarChart
            title={t("leave.departmentTitle")}
            description={t("leave.departmentDescription", { from, to })}
            data={departmentData}
            categoryKey="department"
            series={[
              {
                key: "requests",
                label: t("leave.columns.requests"),
                formatValue: (value) => formatNumber(value, locale),
              },
              {
                key: "approvedDays",
                label: t("leave.columns.approvedDays"),
                formatValue: formatDays,
              },
            ]}
            locale={locale}
            emptyTitle={t("leave.departmentEmptyTitle")}
            emptyDescription={t("leave.departmentEmptyDescription")}
            emptyIcon={CalendarDays}
            summary={t("leave.departmentSummary", {
              departments: formatNumber(data.byDepartment.length, locale),
              requests: formatNumber(totalDepartmentRequests, locale),
              days: formatDays(totalDepartmentDays),
            })}
            columns={[
              t("leave.columns.department"),
              t("leave.columns.requests"),
              t("leave.columns.approvedDays"),
            ]}
            rows={data.byDepartment.map((entry) => [
              entry.departmentName,
              formatNumber(entry.requests, locale),
              formatDays(entry.approvedDays),
            ])}
            tableCaption={t("leave.departmentTitle")}
            defaultFormatValue={formatDays}
            valueAxisFormatter={(value) =>
              formatNumber(value, locale, { maximumFractionDigits: 1 })
            }
          />

          <div className="grid gap-4 xl:grid-cols-2">
            <ReportsTableCard
              title={t("leave.utilizationTableTitle")}
              description={t("leave.utilizationTableDescription", {
                year: yearLabel,
              })}
            >
              <DataTable
                columns={utilizationColumns}
                rows={data.utilization}
                getRowKey={(row) => row.leaveTypeId}
                emptyState={tableEmptyState}
                caption={t("leave.utilizationTableTitle")}
              />
            </ReportsTableCard>

            <ReportsTableCard
              title={t("leave.departmentTableTitle")}
              description={t("leave.departmentTableDescription", { from, to })}
            >
              <DataTable
                columns={departmentColumns}
                rows={data.byDepartment}
                getRowKey={(row) =>
                  row.departmentId ?? `unassigned-${row.departmentName}`
                }
                emptyState={tableEmptyState}
                caption={t("leave.departmentTableTitle")}
              />
            </ReportsTableCard>
          </div>
        </>
      );
    }
  } else {
    content = null;
  }

  return (
    <section
      aria-labelledby="reports-leave-title"
      className="flex flex-col gap-4"
    >
      <ReportsSectionHeading
        id="reports-leave-title"
        title={t("leave.title")}
        description={t("leave.description")}
        action={exportButton}
      />

      {moduleAllowed ? (
        <Card>
          <CardContent className="p-4 sm:p-5">
            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
              <div
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
                role="group"
                aria-label={t("filters.filtersLabel")}
              >
                <div className="sm:col-span-2">
                  <ReportRangeFields
                    idPrefix="leave-range"
                    from={draftFrom}
                    to={draftTo}
                    onFromChange={(value) => {
                      setDraftFrom(value);
                      setRangeError(null);
                    }}
                    onToChange={(value) => {
                      setDraftTo(value);
                      setRangeError(null);
                    }}
                    fromLabel={t("filters.fromLabel")}
                    toLabel={t("filters.toLabel")}
                    error={rangeError}
                  />
                </div>

                <ReportSelectField
                  id="leave-year"
                  label={t("filters.yearLabel")}
                  value={draftYear}
                  onValueChange={setDraftYear}
                  options={yearOptions}
                />

                {canReadDepartments ? (
                  <ReportSelectField
                    id="leave-department"
                    label={t("filters.departmentLabel")}
                    value={draftDepartmentId || REPORT_ALL_VALUE}
                    onValueChange={(value) =>
                      setDraftDepartmentId(
                        value === REPORT_ALL_VALUE ? "" : value,
                      )
                    }
                    options={departmentOptions}
                  />
                ) : null}
              </div>

              <ReportFilterActions
                applyLabel={t("filters.apply")}
                resetLabel={t("filters.reset")}
                onReset={handleReset}
              />
            </form>
          </CardContent>
        </Card>
      ) : null}

      {content}
    </section>
  );
}
