"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  Clock,
  Download,
  UserRoundCheck,
  UserRoundX,
  Users,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CHART_COLORS } from "@/components/charts/chart-theme";
import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import {
  LineTrendChart,
  type LineTrendDatum,
  type LineTrendSeries,
} from "@/components/charts/line-trend-chart";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import { getAttendanceReport } from "@/lib/api/analytics";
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
import type {
  AttendanceAnalytics,
  AttendanceDayPoint,
  AttendanceDepartmentBreakdown,
} from "@/types/api";
import {
  REPORT_ALL_VALUE,
  REPORT_MAX_RANGE_DAYS,
  REPORT_RANGE_ERROR_KEYS,
  REPORTS_DEPARTMENT_OPTIONS_QUERY,
  buildAttendanceReportQuery,
  defaultReportsRange,
  validateReportRange,
} from "./reports-config";
import {
  buildAttendanceCsvRows,
  downloadCsv,
} from "./reports-csv";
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

export function AttendanceReportSection() {
  const t = useTranslations("reports");
  const locale = useLocale();
  const { can } = useAuth();
  const { overview, hasFeature, isLoading: subscriptionLoading } =
    useSubscription();

  const canReadDepartments = can(PERMISSIONS.DEPARTMENT_READ);
  const moduleAllowed = overview === null || hasFeature("attendance");

  const [initialRange] = useState(() => defaultReportsRange());
  const [draftFrom, setDraftFrom] = useState(initialRange.from);
  const [draftTo, setDraftTo] = useState(initialRange.to);
  const [draftDepartmentId, setDraftDepartmentId] = useState("");
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [appliedFilters, setAppliedFilters] = useState(() =>
    buildAttendanceReportQuery({
      from: initialRange.from,
      to: initialRange.to,
      departmentId: "",
    }),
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
    queryKey: queryKeys.reports.attendance(appliedFilters),
    queryFn: () => getAttendanceReport(appliedFilters),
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
      buildAttendanceReportQuery({
        from: draftFrom,
        to: draftTo,
        departmentId: draftDepartmentId,
      }),
    );
  }

  function handleReset() {
    const nextRange = defaultReportsRange();
    setDraftFrom(nextRange.from);
    setDraftTo(nextRange.to);
    setDraftDepartmentId("");
    setRangeError(null);
    setAppliedFilters(
      buildAttendanceReportQuery({
        from: nextRange.from,
        to: nextRange.to,
        departmentId: "",
      }),
    );
  }

  function handleExport(data: AttendanceAnalytics) {
    const rows = buildAttendanceCsvRows(
      data,
      {
        scope: t("attendance.export.scope"),
        name: t("attendance.export.name"),
        summary: t("attendance.export.summary"),
        total: t("attendance.export.total"),
        daily: t("attendance.export.daily"),
        department: t("attendance.export.department"),
        attendanceRate: t("attendance.export.attendanceRate"),
        punctualityRate: t("attendance.export.punctualityRate"),
        present: t("attendance.export.present"),
        late: t("attendance.export.late"),
        absent: t("attendance.export.absent"),
        halfDay: t("attendance.export.halfDay"),
        onLeave: t("attendance.export.onLeave"),
        holiday: t("attendance.export.holiday"),
        records: t("attendance.export.records"),
      },
      {
        locale,
        formatDate: (value) => formatDateOnly(value, locale),
      },
    );
    downloadCsv(`attendance-report-${data.from}-to-${data.to}.csv`, rows);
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
      (query.data.totals.records > 0 ||
        query.data.byDay.length > 0 ||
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
        title={t("attendance.lockedTitle")}
        description={t("attendance.lockedDescription")}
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
          title={t("attendance.lockedTitle")}
          description={t("attendance.lockedDescription")}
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
    const empty =
      data.totals.records === 0 &&
      data.byDay.length === 0 &&
      data.byDepartment.length === 0;

    if (empty) {
      content = (
        <ReportsEmptyCard
          icon={CalendarDays}
          title={t("attendance.emptyTitle")}
          description={t("attendance.emptyDescription", { from, to })}
        />
      );
    } else {
      const lineData: LineTrendDatum[] = data.byDay.map((point) => ({
        date: point.date,
        attendanceRate: point.attendanceRate,
        punctualityRate: point.punctualityRate,
      }));
      const lineSeries: LineTrendSeries[] = [
        {
          key: "attendanceRate",
          label: t("attendance.series.attendanceRate"),
          color: CHART_COLORS.primary,
          formatValue: (value) => formatRate(value, locale),
        },
        {
          key: "punctualityRate",
          label: t("attendance.series.punctualityRate"),
          color: CHART_COLORS.teal,
          formatValue: (value) => formatRate(value, locale),
        },
      ];
      const departmentData = data.byDepartment.map((department) => ({
        department: department.departmentName,
        attendanceRate: department.attendanceRate,
      }));
      const departmentRates = data.byDepartment.map(
        (department) => department.attendanceRate,
      );
      const lowestRate =
        departmentRates.length > 0 ? Math.min(...departmentRates) : null;
      const highestRate =
        departmentRates.length > 0 ? Math.max(...departmentRates) : null;

      const dailyColumns: DataTableColumn<AttendanceDayPoint>[] = [
        {
          id: "date",
          header: t("attendance.columns.date"),
          cell: (row) => (
            <span className="whitespace-nowrap font-medium text-foreground">
              {formatDateOnly(row.date, locale)}
            </span>
          ),
        },
        {
          id: "attendanceRate",
          header: t("attendance.columns.attendanceRate"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          cell: (row) => formatRate(row.attendanceRate, locale),
        },
        {
          id: "punctualityRate",
          header: t("attendance.columns.punctualityRate"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          hideOnMobile: true,
          cell: (row) => formatRate(row.punctualityRate, locale),
        },
        {
          id: "present",
          header: t("attendance.columns.present"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          cell: (row) => formatNumber(row.present, locale),
        },
        {
          id: "late",
          header: t("attendance.columns.late"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          hideOnMobile: true,
          cell: (row) => formatNumber(row.late, locale),
        },
        {
          id: "absent",
          header: t("attendance.columns.absent"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          hideOnMobile: true,
          cell: (row) => formatNumber(row.absent, locale),
        },
        {
          id: "records",
          header: t("attendance.columns.records"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          hideOnMobile: true,
          cell: (row) => formatNumber(row.records, locale),
        },
      ];

      const departmentColumns: DataTableColumn<AttendanceDepartmentBreakdown>[] = [
        {
          id: "department",
          header: t("attendance.columns.department"),
          cell: (row) => (
            <span className="font-medium text-foreground">
              {row.departmentName}
            </span>
          ),
        },
        {
          id: "attendanceRate",
          header: t("attendance.columns.attendanceRate"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          cell: (row) => formatRate(row.attendanceRate, locale),
        },
        {
          id: "present",
          header: t("attendance.columns.present"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          cell: (row) => formatNumber(row.present, locale),
        },
        {
          id: "late",
          header: t("attendance.columns.late"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          hideOnMobile: true,
          cell: (row) => formatNumber(row.late, locale),
        },
        {
          id: "absent",
          header: t("attendance.columns.absent"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          hideOnMobile: true,
          cell: (row) => formatNumber(row.absent, locale),
        },
        {
          id: "records",
          header: t("attendance.columns.records"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          hideOnMobile: true,
          cell: (row) => formatNumber(row.records, locale),
        },
      ];

      const tableEmptyState = (
        <EmptyState
          compact
          icon={CalendarDays}
          title={t("attendance.tableEmptyTitle")}
          description={t("attendance.tableEmptyDescription")}
        />
      );

      content = (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={t("attendance.cards.rate")}
              value={formatRate(data.totals.attendanceRate, locale)}
              icon={CalendarDays}
              tone="primary"
            />
            <StatCard
              label={t("attendance.cards.present")}
              value={formatNumber(data.totals.present, locale)}
              icon={UserRoundCheck}
              tone="success"
            />
            <StatCard
              label={t("attendance.cards.late")}
              value={formatNumber(data.totals.late, locale)}
              icon={Clock}
              tone="warning"
            />
            <StatCard
              label={t("attendance.cards.absent")}
              value={formatNumber(data.totals.absent, locale)}
              icon={UserRoundX}
              tone="danger"
            />
          </div>

          <LineTrendChart
            title={t("attendance.lineTitle")}
            description={t("attendance.lineDescription", { from, to })}
            data={lineData}
            xKey="date"
            series={lineSeries}
            locale={locale}
            summary={t("attendance.lineSummary", {
              rate: formatRate(data.totals.attendanceRate, locale),
              punctuality: formatRate(data.totals.punctualityRate, locale),
              days: formatNumber(data.byDay.length, locale),
            })}
            columns={[
              t("attendance.columns.date"),
              t("attendance.columns.attendanceRate"),
              t("attendance.columns.punctualityRate"),
              t("attendance.columns.present"),
              t("attendance.columns.late"),
              t("attendance.columns.absent"),
            ]}
            rows={data.byDay.map((point) => [
              formatDateOnly(point.date, locale),
              formatRate(point.attendanceRate, locale),
              formatRate(point.punctualityRate, locale),
              formatNumber(point.present, locale),
              formatNumber(point.late, locale),
              formatNumber(point.absent, locale),
            ])}
            tableCaption={t("attendance.lineTitle")}
            emptyTitle={t("attendance.lineEmptyTitle")}
            emptyDescription={t("attendance.lineEmptyDescription")}
            emptyIcon={CalendarDays}
            formatXLabel={(value) =>
              formatDateOnly(value, locale, { month: "short", day: "numeric" })
            }
            formatXTooltipLabel={(value) => formatDateOnly(value, locale)}
            leftAxisDomain={[0, 100]}
            leftAxisFormatter={(value) => formatRate(value, locale, 0)}
          />

          <HorizontalBarChart
            title={t("attendance.departmentTitle")}
            description={t("attendance.departmentDescription", { from, to })}
            data={departmentData}
            categoryKey="department"
            series={[
              {
                key: "attendanceRate",
                label: t("attendance.series.department"),
                formatValue: (value) => formatRate(value, locale),
              },
            ]}
            locale={locale}
            emptyTitle={t("attendance.departmentEmptyTitle")}
            emptyDescription={t("attendance.departmentEmptyDescription")}
            emptyIcon={Users}
            summary={t("attendance.departmentSummary", {
              lowest: formatRate(lowestRate, locale),
              highest: formatRate(highestRate, locale),
            })}
            columns={[
              t("attendance.columns.department"),
              t("attendance.columns.attendanceRate"),
              t("attendance.columns.present"),
              t("attendance.columns.late"),
              t("attendance.columns.absent"),
            ]}
            rows={data.byDepartment.map((department) => [
              department.departmentName,
              formatRate(department.attendanceRate, locale),
              formatNumber(department.present, locale),
              formatNumber(department.late, locale),
              formatNumber(department.absent, locale),
            ])}
            tableCaption={t("attendance.departmentTitle")}
            valueAxisFormatter={(value) => formatRate(value, locale, 0)}
          />

          <div className="grid gap-4 xl:grid-cols-2">
            <ReportsTableCard
              title={t("attendance.dailyTableTitle")}
              description={t("attendance.dailyTableDescription", { from, to })}
            >
              <div className="max-h-[420px] overflow-y-auto">
                <DataTable
                  columns={dailyColumns}
                  rows={data.byDay}
                  getRowKey={(row) => row.date}
                  emptyState={tableEmptyState}
                  caption={t("attendance.dailyTableTitle")}
                />
              </div>
            </ReportsTableCard>

            <ReportsTableCard
              title={t("attendance.departmentTableTitle")}
              description={t("attendance.departmentTableDescription", {
                from,
                to,
              })}
            >
              <DataTable
                columns={departmentColumns}
                rows={data.byDepartment}
                getRowKey={(row) =>
                  row.departmentId ?? `unassigned-${row.departmentName}`
                }
                emptyState={tableEmptyState}
                caption={t("attendance.departmentTableTitle")}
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
      aria-labelledby="reports-attendance-title"
      className="flex flex-col gap-4"
    >
      <ReportsSectionHeading
        id="reports-attendance-title"
        title={t("attendance.title")}
        description={t("attendance.description")}
        action={exportButton}
      />

      {moduleAllowed ? (
        <Card>
          <CardContent className="p-4 sm:p-5">
            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
              <div
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
                role="group"
                aria-label={t("filters.filtersLabel")}
              >
                <div className="sm:col-span-2">
                  <ReportRangeFields
                    idPrefix="attendance-range"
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

                {canReadDepartments ? (
                  <ReportSelectField
                    id="attendance-department"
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
