"use client";

import { useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { CalendarX2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import { getAttendanceSummary } from "@/lib/api/attendance";
import { isFeatureUnavailableError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import {
  formatDateOnly,
  formatMinutes,
  formatNumber,
} from "@/lib/utils/format";
import type { Department } from "@/types/api";
import {
  buildAttendanceSummaryQuery,
  defaultAttendanceSummaryFilters,
  type AttendanceSummaryFilters,
} from "./attendance-admin-utils";
import { resolveAttendanceError } from "./attendance-errors";
import {
  createAttendanceSummaryFilterSchema,
  type AttendanceSummaryFilterValues,
} from "./attendance-schemas";

const ALL_DEPARTMENTS_VALUE = "__all__";

interface AttendanceSummarySectionProps {
  filters: AttendanceSummaryFilters;
  onApply: (filters: AttendanceSummaryFilters) => void;
  departments: readonly Department[];
}

export function AttendanceSummarySection({
  filters,
  onApply,
  departments,
}: AttendanceSummarySectionProps) {
  const t = useTranslations("attendance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const schema = useMemo(() => createAttendanceSummaryFilterSchema(t), [t]);

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<AttendanceSummaryFilterValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: {
      from: filters.from,
      to: filters.to,
      departmentId: filters.departmentId,
    },
  });

  const queryParams = useMemo(() => buildAttendanceSummaryQuery(filters), [filters]);

  const summaryQuery = useQuery({
    queryKey: queryKeys.attendance.summary(queryParams),
    queryFn: () => getAttendanceSummary(queryParams),
    retry: false,
    staleTime: 30_000,
  });

  const onSubmit = handleSubmit((values) => {
    const next: AttendanceSummaryFilters = {
      from: values.from.trim(),
      to: values.to.trim(),
      departmentId: values.departmentId.trim(),
    };
    reset(next);
    onApply(next);
  });

  function handleClear() {
    const defaults = defaultAttendanceSummaryFilters();
    reset(defaults);
    onApply(defaults);
  }

  const data = summaryQuery.data;
  const fromLabel = formatDateOnly(data?.from ?? filters.from, locale);
  const toLabel = formatDateOnly(data?.to ?? filters.to, locale);

  const cards = data
    ? [
        {
          key: "records",
          label: t("summary.cards.records"),
          value: formatNumber(data.totals.records, locale),
        },
        {
          key: "employees",
          label: t("summary.cards.employees"),
          value: formatNumber(data.totals.employees, locale),
        },
        {
          key: "present",
          label: t("summary.cards.present"),
          value: formatNumber(data.totals.present, locale),
        },
        {
          key: "absent",
          label: t("summary.cards.absent"),
          value: formatNumber(data.totals.absent, locale),
        },
        {
          key: "late",
          label: t("summary.cards.late"),
          value: formatNumber(data.totals.late, locale),
        },
        {
          key: "halfDay",
          label: t("summary.cards.halfDay"),
          value: formatNumber(data.totals.halfDay, locale),
        },
        {
          key: "onLeave",
          label: t("summary.cards.onLeave"),
          value: formatNumber(data.totals.onLeave, locale),
        },
        {
          key: "holiday",
          label: t("summary.cards.holiday"),
          value: formatNumber(data.totals.holiday, locale),
        },
        {
          key: "worked",
          label: t("summary.cards.worked"),
          value: formatMinutes(data.totals.workedMinutes),
        },
        {
          key: "lateTime",
          label: t("summary.cards.lateTime"),
          value: formatMinutes(data.totals.lateMinutes),
        },
      ]
    : [];

  function renderSummaryContent() {
    if (summaryQuery.isLoading) {
      return (
        <div
          role="status"
          aria-label={t("summary.loading")}
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5"
        >
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      );
    }

    if (summaryQuery.isError) {
      if (isFeatureUnavailableError(summaryQuery.error)) {
        return (
          <FeatureLockedCard
            title={t("access.featureTitle")}
            description={t("access.featureDescription")}
            actionLabel={t("access.featureAction")}
            actionHref="/settings/subscription"
          />
        );
      }
      return (
        <Card>
          <ErrorState
            compact
            title={t("summary.errorTitle")}
            description={resolveAttendanceError(summaryQuery.error, t)}
            onRetry={() => void summaryQuery.refetch()}
            retryLabel={tCommon("retry")}
          />
        </Card>
      );
    }

    if (!data) {
      return null;
    }

    if (data.totals.records === 0) {
      return (
        <Card>
          <EmptyState
            compact
            icon={CalendarX2}
            title={t("summary.emptyTitle")}
            description={t("summary.emptyDescription")}
          />
        </Card>
      );
    }

    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {cards.map((card) => (
          <Card key={card.key}>
            <CardContent className="flex flex-col gap-1 p-4">
              <p className="text-xs font-medium text-muted-foreground">{card.label}</p>
              <p className="font-display text-2xl font-semibold tabular-nums text-foreground">
                {card.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const fromError = errors.from?.message;
  const toError = errors.to?.message;
  const departmentError = errors.departmentId?.message;

  return (
    <section aria-labelledby="attendance-summary-title" className="flex flex-col gap-4">
      <div>
        <h2
          id="attendance-summary-title"
          className="font-display text-lg font-semibold tracking-tight text-foreground"
        >
          {t("summary.title")}
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {t("summary.description", { from: fromLabel, to: toLabel })}
        </p>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            noValidate
            onSubmit={onSubmit}
            aria-label={t("summary.filtersLabel")}
            className="flex flex-col gap-4"
          >
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto] xl:items-end">
              <FormField
                htmlFor="attendance-summary-from"
                label={t("summary.fromLabel")}
                error={fromError}
              >
                <Input
                  id="attendance-summary-from"
                  type="date"
                  disabled={summaryQuery.isFetching}
                  aria-invalid={fromError ? true : undefined}
                  aria-describedby={fieldDescribedBy("attendance-summary-from", fromError)}
                  {...register("from")}
                />
              </FormField>

              <FormField
                htmlFor="attendance-summary-to"
                label={t("summary.toLabel")}
                error={toError}
              >
                <Input
                  id="attendance-summary-to"
                  type="date"
                  disabled={summaryQuery.isFetching}
                  aria-invalid={toError ? true : undefined}
                  aria-describedby={fieldDescribedBy("attendance-summary-to", toError)}
                  {...register("to")}
                />
              </FormField>

              <FormField
                htmlFor="attendance-summary-department"
                label={t("summary.departmentLabel")}
                error={departmentError}
              >
                <Controller
                  control={control}
                  name="departmentId"
                  render={({ field }) => (
                    <Select
                      value={field.value === "" ? ALL_DEPARTMENTS_VALUE : field.value}
                      onValueChange={(value) => {
                        field.onChange(value === ALL_DEPARTMENTS_VALUE ? "" : value);
                      }}
                      disabled={summaryQuery.isFetching}
                    >
                      <SelectTrigger
                        id="attendance-summary-department"
                        aria-label={t("summary.departmentLabel")}
                        aria-invalid={departmentError ? true : undefined}
                        aria-describedby={fieldDescribedBy(
                          "attendance-summary-department",
                          departmentError,
                        )}
                        onBlur={field.onBlur}
                      >
                        <SelectValue placeholder={t("summary.allDepartments")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL_DEPARTMENTS_VALUE}>
                          {t("summary.allDepartments")}
                        </SelectItem>
                        {departments.map((department) => (
                          <SelectItem key={department.id} value={department.id}>
                            {department.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </FormField>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  disabled={summaryQuery.isFetching}
                  aria-busy={summaryQuery.isFetching || undefined}
                >
                  {t("summary.apply")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleClear}
                  disabled={summaryQuery.isFetching}
                >
                  {t("summary.clear")}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {renderSummaryContent()}
    </section>
  );
}
