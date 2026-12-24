"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  CalendarDays,
  Download,
  UserRoundCheck,
  Users,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { BarTrendChart } from "@/components/charts/bar-trend-chart";
import { CategoryDonutChart } from "@/components/charts/category-donut-chart";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { FormField } from "@/components/shared/form-field";
import { StatCard } from "@/components/shared/stat-card";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import {
  EMPLOYMENT_STATUS_KEYS,
  EMPLOYMENT_TYPE_KEYS,
} from "@/features/employees/employee-config";
import { getHeadcountReport, type HeadcountReportQuery } from "@/lib/api/analytics";
import { getDepartments, getDesignations } from "@/lib/api/departments";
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
import type { HeadcountReport } from "@/types/api";
import {
  REPORT_ALL_VALUE,
  REPORT_EMPLOYMENT_STATUS_ORDER,
  REPORT_EMPLOYMENT_TYPE_ORDER,
  REPORTS_DEPARTMENT_OPTIONS_QUERY,
  REPORTS_DESIGNATION_OPTIONS_QUERY,
  buildHeadcountReportQuery,
  calculateShare,
  defaultAsOfDate,
  isReportEmploymentStatus,
  isReportEmploymentType,
  isValidReportDate,
} from "./reports-config";
import {
  buildHeadcountCsvRows,
  downloadCsv,
} from "./reports-csv";
import { resolveReportError } from "./reports-errors";
import {
  ReportFilterActions,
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

type DepartmentRow = HeadcountReport["byDepartment"][number];
type DesignationRow = HeadcountReport["byDesignation"][number];

export function HeadcountReportSection() {
  const t = useTranslations("reports");
  const tEmployees = useTranslations("employees");
  const locale = useLocale();
  const { can } = useAuth();
  const { overview, isLoading: subscriptionLoading } = useSubscription();

  const canReadDepartments = can(PERMISSIONS.DEPARTMENT_READ);
  const canReadDesignations = can(PERMISSIONS.DESIGNATION_READ);

  const [initialAsOf] = useState(() => defaultAsOfDate());
  const [draftAsOf, setDraftAsOf] = useState(initialAsOf);
  const [draftDepartmentId, setDraftDepartmentId] = useState("");
  const [draftDesignationId, setDraftDesignationId] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [asOfError, setAsOfError] = useState<string | null>(null);
  const [appliedFilters, setAppliedFilters] = useState<HeadcountReportQuery>(() => ({
    asOf: initialAsOf,
  }));

  const departmentsQuery = useQuery({
    queryKey: queryKeys.departments.list(REPORTS_DEPARTMENT_OPTIONS_QUERY),
    queryFn: () => getDepartments({ ...REPORTS_DEPARTMENT_OPTIONS_QUERY }),
    enabled: canReadDepartments && !(subscriptionLoading && !overview),
    retry: false,
    staleTime: 5 * 60_000,
  });

  const designationsQuery = useQuery({
    queryKey: queryKeys.designations.list(REPORTS_DESIGNATION_OPTIONS_QUERY),
    queryFn: () => getDesignations({ ...REPORTS_DESIGNATION_OPTIONS_QUERY }),
    enabled: canReadDesignations && !(subscriptionLoading && !overview),
    retry: false,
    staleTime: 5 * 60_000,
  });

  const query = useQuery({
    queryKey: queryKeys.reports.headcount(appliedFilters),
    queryFn: () => getHeadcountReport(appliedFilters),
    enabled: !(subscriptionLoading && !overview),
    retry: false,
    staleTime: 60_000,
  });

  const departments = departmentsQuery.data?.data ?? [];
  const designations = designationsQuery.data?.data ?? [];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidReportDate(draftAsOf)) {
      setAsOfError(t("filters.errors.invalidDate"));
      return;
    }
    setAsOfError(null);
    setAppliedFilters(
      buildHeadcountReportQuery({
        asOf: draftAsOf,
        departmentId: draftDepartmentId,
        designationId: draftDesignationId,
        employmentStatus: draftStatus,
      }),
    );
  }

  function handleReset() {
    const nextAsOf = defaultAsOfDate();
    setDraftAsOf(nextAsOf);
    setDraftDepartmentId("");
    setDraftDesignationId("");
    setDraftStatus("");
    setAsOfError(null);
    setAppliedFilters({ asOf: nextAsOf });
  }

  function handleExport(data: HeadcountReport) {
    const rows = buildHeadcountCsvRows(
      data,
      {
        section: t("headcount.export.section"),
        label: t("headcount.export.label"),
        value: t("headcount.export.value"),
        summary: t("headcount.export.summary"),
        asOf: t("headcount.export.asOf"),
        totalEmployees: t("headcount.export.totalEmployees"),
        byStatus: t("headcount.export.byStatus"),
        byEmploymentType: t("headcount.export.byEmploymentType"),
        byDepartment: t("headcount.export.byDepartment"),
        byDesignation: t("headcount.export.byDesignation"),
      },
      {
        formatDate: (value) => formatDateOnly(value, locale),
        statusLabel: (status) => tEmployees(EMPLOYMENT_STATUS_KEYS[status]),
        typeLabel: (type) => tEmployees(EMPLOYMENT_TYPE_KEYS[type]),
      },
    );
    downloadCsv(`headcount-report-${data.asOf}.csv`, rows);
  }

  const departmentOptions = [
    { value: REPORT_ALL_VALUE, label: t("filters.allDepartments") },
    ...departments.map((department) => ({
      value: department.id,
      label: department.name,
    })),
  ];
  const designationOptions = [
    { value: REPORT_ALL_VALUE, label: t("filters.allDesignations") },
    ...designations.map((designation) => ({
      value: designation.id,
      label: designation.title,
    })),
  ];
  const statusOptions = [
    { value: REPORT_ALL_VALUE, label: t("filters.allStatuses") },
    ...REPORT_EMPLOYMENT_STATUS_ORDER.map((status) => ({
      value: status,
      label: tEmployees(EMPLOYMENT_STATUS_KEYS[status]),
    })),
  ];

  const hasData = Boolean(
    query.data &&
      (query.data.totalEmployees > 0 ||
        query.data.byDepartment.length > 0 ||
        query.data.byDesignation.length > 0),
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
      disabled={!hasData || query.isLoading || query.isError}
    >
      <Download aria-hidden="true" />
      {t("export.button")}
    </Button>
  );

  let content;

  if (query.isLoading) {
    content = <ReportsLoadingCard loadingLabel={t("loading")} />;
  } else if (query.isError) {
    if (isFeatureUnavailableError(query.error)) {
      content = (
        <FeatureLockedCard
          title={t("headcount.lockedTitle")}
          description={t("headcount.lockedDescription")}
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
    const date = formatDateOnly(data.asOf, locale);
    const empty =
      data.totalEmployees === 0 &&
      data.byDepartment.length === 0 &&
      data.byDesignation.length === 0;

    if (empty) {
      content = (
        <ReportsEmptyCard
          icon={Users}
          title={t("headcount.emptyTitle")}
          description={t("headcount.emptyDescription", { date })}
        />
      );
    } else {
      const countFormat = (value: number) => formatNumber(value, locale);
      const statusItems = REPORT_EMPLOYMENT_STATUS_ORDER.map((status) => ({
        key: status,
        label: tEmployees(EMPLOYMENT_STATUS_KEYS[status]),
        value: data.byStatus[status] ?? 0,
      }));
      const typeData = REPORT_EMPLOYMENT_TYPE_ORDER.map((type) => ({
        type,
        count: data.byEmploymentType[type] ?? 0,
      }));
      const formatType = (value: string) =>
        isReportEmploymentType(value)
          ? tEmployees(EMPLOYMENT_TYPE_KEYS[value])
          : value;

      const departmentColumns: DataTableColumn<DepartmentRow>[] = [
        {
          id: "department",
          header: t("headcount.columns.department"),
          cell: (row) => (
            <span className="font-medium text-foreground">
              {row.departmentName}
            </span>
          ),
        },
        {
          id: "employees",
          header: t("headcount.columns.employees"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          cell: (row) => formatNumber(row.count, locale),
        },
        {
          id: "share",
          header: t("headcount.columns.share"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          cell: (row) =>
            formatRate(calculateShare(row.count, data.totalEmployees), locale),
        },
      ];

      const designationColumns: DataTableColumn<DesignationRow>[] = [
        {
          id: "designation",
          header: t("headcount.columns.designation"),
          cell: (row) => (
            <span className="font-medium text-foreground">
              {row.designationTitle}
            </span>
          ),
        },
        {
          id: "employees",
          header: t("headcount.columns.employees"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          cell: (row) => formatNumber(row.count, locale),
        },
        {
          id: "share",
          header: t("headcount.columns.share"),
          headerClassName: "text-right",
          className: "text-right tabular-nums",
          cell: (row) =>
            formatRate(calculateShare(row.count, data.totalEmployees), locale),
        },
      ];

      const tableEmptyState = (
        <EmptyState
          compact
          icon={Users}
          title={t("headcount.tableEmptyTitle")}
          description={t("headcount.tableEmptyDescription")}
        />
      );

      content = (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={t("headcount.cards.total")}
              value={formatNumber(data.totalEmployees, locale)}
              hint={t("headcount.asOfSummary", { date })}
              icon={Users}
              tone="primary"
            />
            <StatCard
              label={t("headcount.cards.active")}
              value={formatNumber(data.byStatus.ACTIVE ?? 0, locale)}
              icon={UserRoundCheck}
              tone="success"
            />
            <StatCard
              label={t("headcount.cards.onLeave")}
              value={formatNumber(data.byStatus.ON_LEAVE ?? 0, locale)}
              icon={CalendarDays}
              tone="warning"
            />
            <StatCard
              label={t("headcount.cards.departments")}
              value={formatNumber(data.byDepartment.length, locale)}
              icon={Building2}
              tone="teal"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <CategoryDonutChart
              title={t("headcount.statusTitle")}
              description={t("headcount.statusDescription", { date })}
              items={statusItems}
              totalValue={formatNumber(data.totalEmployees, locale)}
              totalLabel={t("headcount.statusTotalLabel")}
              summary={t("headcount.statusSummary", {
                total: formatNumber(data.totalEmployees, locale),
                date,
                active: formatNumber(data.byStatus.ACTIVE ?? 0, locale),
                inactive: formatNumber(data.byStatus.INACTIVE ?? 0, locale),
                terminated: formatNumber(data.byStatus.TERMINATED ?? 0, locale),
                onLeave: formatNumber(data.byStatus.ON_LEAVE ?? 0, locale),
              })}
              emptyTitle={t("headcount.statusEmptyTitle")}
              emptyDescription={t("headcount.statusEmptyDescription")}
              emptyIcon={Users}
              labelHeader={t("headcount.columns.status")}
              valueHeader={t("headcount.columns.count")}
              locale={locale}
            />

            <BarTrendChart
              title={t("headcount.typeTitle")}
              description={t("headcount.typeDescription", { date })}
              data={typeData}
              xKey="type"
              series={[
                {
                  key: "count",
                  label: t("headcount.columns.employees"),
                  formatValue: countFormat,
                },
              ]}
              locale={locale}
              summary={t("headcount.typeSummary", {
                total: formatNumber(data.totalEmployees, locale),
                date,
                fullTime: formatNumber(data.byEmploymentType.FULL_TIME ?? 0, locale),
                partTime: formatNumber(data.byEmploymentType.PART_TIME ?? 0, locale),
                contract: formatNumber(data.byEmploymentType.CONTRACT ?? 0, locale),
                intern: formatNumber(data.byEmploymentType.INTERN ?? 0, locale),
              })}
              columns={[
                t("headcount.columns.employmentType"),
                t("headcount.columns.employees"),
              ]}
              rows={typeData.map((entry) => [
                formatType(entry.type),
                formatNumber(entry.count, locale),
              ])}
              tableCaption={t("headcount.typeTitle")}
              emptyTitle={t("headcount.typeEmptyTitle")}
              emptyDescription={t("headcount.typeEmptyDescription")}
              emptyIcon={Users}
              formatXLabel={formatType}
              formatXTooltipLabel={formatType}
              defaultFormatValue={countFormat}
              leftAxisFormatter={(value) =>
                formatNumber(value, locale, { maximumFractionDigits: 0 })
              }
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <ReportsTableCard
              title={t("headcount.departmentTableTitle")}
              description={t("headcount.departmentTableDescription", { date })}
            >
              <DataTable
                columns={departmentColumns}
                rows={data.byDepartment}
                getRowKey={(row) =>
                  row.departmentId ?? `unassigned-${row.departmentName}`
                }
                emptyState={tableEmptyState}
                caption={t("headcount.departmentTableTitle")}
              />
            </ReportsTableCard>

            <ReportsTableCard
              title={t("headcount.designationTableTitle")}
              description={t("headcount.designationTableDescription", { date })}
            >
              <DataTable
                columns={designationColumns}
                rows={data.byDesignation}
                getRowKey={(row) =>
                  row.designationId ?? `unassigned-${row.designationTitle}`
                }
                emptyState={tableEmptyState}
                caption={t("headcount.designationTableTitle")}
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
      aria-labelledby="reports-headcount-title"
      className="flex flex-col gap-4"
    >
      <ReportsSectionHeading
        id="reports-headcount-title"
        title={t("headcount.title")}
        description={t("headcount.description")}
        action={exportButton}
      />

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <div
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
              role="group"
              aria-label={t("filters.filtersLabel")}
            >
              <FormField
                htmlFor="headcount-as-of"
                label={t("filters.asOfLabel")}
                error={asOfError ?? undefined}
              >
                <Input
                  id="headcount-as-of"
                  name="asOf"
                  type="date"
                  value={draftAsOf}
                  onChange={(event) => {
                    setDraftAsOf(event.target.value);
                    setAsOfError(null);
                  }}
                  aria-invalid={Boolean(asOfError)}
                  aria-describedby={asOfError ? "headcount-as-of-error" : undefined}
                />
              </FormField>

              {canReadDepartments ? (
                <ReportSelectField
                  id="headcount-department"
                  label={t("filters.departmentLabel")}
                  value={draftDepartmentId || REPORT_ALL_VALUE}
                  onValueChange={(value) =>
                    setDraftDepartmentId(value === REPORT_ALL_VALUE ? "" : value)
                  }
                  options={departmentOptions}
                />
              ) : null}

              {canReadDesignations ? (
                <ReportSelectField
                  id="headcount-designation"
                  label={t("filters.designationLabel")}
                  value={draftDesignationId || REPORT_ALL_VALUE}
                  onValueChange={(value) =>
                    setDraftDesignationId(value === REPORT_ALL_VALUE ? "" : value)
                  }
                  options={designationOptions}
                />
              ) : null}

              <ReportSelectField
                id="headcount-status"
                label={t("filters.employmentStatusLabel")}
                value={draftStatus || REPORT_ALL_VALUE}
                onValueChange={(value) =>
                  setDraftStatus(
                    value === REPORT_ALL_VALUE || !isReportEmploymentStatus(value)
                      ? ""
                      : value,
                  )
                }
                options={statusOptions}
              />
            </div>

            <ReportFilterActions
              applyLabel={t("filters.apply")}
              resetLabel={t("filters.reset")}
              onReset={handleReset}
            />
          </form>
        </CardContent>
      </Card>

      {content}
    </section>
  );
}
