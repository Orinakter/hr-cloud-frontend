"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarDays, CalendarX2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { Pagination } from "@/components/shared/pagination";
import { getMyAttendance } from "@/lib/api/attendance";
import { queryKeys } from "@/lib/queries/keys";
import { formatDateOnly, formatMinutes, formatTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { AttendanceRecord } from "@/types/api";
import {
  ATTENDANCE_STATUS_BADGE,
  ATTENDANCE_STATUS_KEYS,
} from "./attendance-config";
import { resolveAttendanceError } from "./attendance-errors";
import {
  createAttendanceFilterSchema,
  type AttendanceFilterValues,
} from "./attendance-schemas";
import {
  EMPTY_ATTENDANCE_FILTERS,
  buildMyAttendanceQuery,
  normalizeAttendanceFilters,
} from "./attendance-utils";

export function SelfAttendanceHistory() {
  const t = useTranslations("attendance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const schema = useMemo(() => createAttendanceFilterSchema(t), [t]);

  const [appliedFilters, setAppliedFilters] = useState<AttendanceFilterValues>(
    EMPTY_ATTENDANCE_FILTERS,
  );
  const [page, setPage] = useState(1);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AttendanceFilterValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY_ATTENDANCE_FILTERS,
    mode: "onSubmit",
  });

  const queryParams = useMemo(
    () => buildMyAttendanceQuery(page, appliedFilters),
    [page, appliedFilters],
  );

  const historyQuery = useQuery({
    queryKey: queryKeys.attendance.me(queryParams),
    queryFn: () => getMyAttendance(queryParams),
    retry: false,
    staleTime: 30_000,
  });

  const hasAppliedFilters = appliedFilters.from !== "" || appliedFilters.to !== "";

  const onSubmit = handleSubmit((values) => {
    setAppliedFilters(normalizeAttendanceFilters(values));
    setPage(1);
  });

  function handleClear() {
    reset(EMPTY_ATTENDANCE_FILTERS);
    setAppliedFilters(EMPTY_ATTENDANCE_FILTERS);
    setPage(1);
  }

  const rows = historyQuery.data?.data ?? [];
  const meta = historyQuery.data?.meta;

  const columns: DataTableColumn<AttendanceRecord>[] = [
    {
      id: "date",
      header: t("self.history.columns.date"),
      cell: (record) => (
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="whitespace-nowrap text-sm font-semibold text-foreground tabular-nums">
            {formatDateOnly(record.date, locale)}
          </span>
          {record.shift ? (
            <span className="whitespace-nowrap text-xs text-muted-foreground">
              {record.shift.name} ·{" "}
              {t("self.history.shiftTime", {
                start: formatTime(record.shift.startTime, locale),
                end: formatTime(record.shift.endTime, locale),
              })}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      id: "status",
      header: t("self.history.columns.status"),
      cell: (record) => (
        <Badge variant={ATTENDANCE_STATUS_BADGE[record.status]}>
          {t(ATTENDANCE_STATUS_KEYS[record.status])}
        </Badge>
      ),
    },
    {
      id: "checkIn",
      header: t("self.history.columns.checkIn"),
      cell: (record) => (
        <span
          className={cn(
            "whitespace-nowrap text-sm tabular-nums",
            record.checkInAt ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {record.checkInAt
            ? formatTime(record.checkInAt, locale)
            : t("self.history.notRecorded")}
        </span>
      ),
    },
    {
      id: "checkOut",
      header: t("self.history.columns.checkOut"),
      hideOnMobile: true,
      cell: (record) => (
        <span
          className={cn(
            "whitespace-nowrap text-sm tabular-nums",
            record.checkOutAt ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {record.checkOutAt
            ? formatTime(record.checkOutAt, locale)
            : t("self.history.notRecorded")}
        </span>
      ),
    },
    {
      id: "worked",
      header: t("self.history.columns.worked"),
      hideOnMobile: true,
      cell: (record) => (
        <span
          className={cn(
            "whitespace-nowrap text-sm tabular-nums",
            record.workedMinutes !== null ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {record.workedMinutes !== null
            ? formatMinutes(record.workedMinutes)
            : t("self.history.notAvailable")}
        </span>
      ),
    },
    {
      id: "late",
      header: t("self.history.columns.late"),
      hideOnMobile: true,
      cell: (record) => (
        <span
          className={cn(
            "whitespace-nowrap text-sm tabular-nums",
            record.lateMinutes > 0
              ? "font-semibold text-warning-strong"
              : "text-muted-foreground",
          )}
        >
          {record.lateMinutes > 0
            ? formatMinutes(record.lateMinutes)
            : t("self.today.onTime")}
        </span>
      ),
    },
  ];

  const emptyState = hasAppliedFilters ? (
    <EmptyState
      icon={CalendarX2}
      title={t("self.history.noMatchesTitle")}
      description={t("self.history.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={handleClear}>
          <X aria-hidden="true" />
          {t("self.history.clear")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={CalendarDays}
      title={t("self.history.emptyTitle")}
      description={t("self.history.emptyDescription")}
    />
  );

  return (
    <section className="flex flex-col gap-4" aria-labelledby="attendance-history-heading">
      <Card>
        <CardHeader className="pb-4">
          <CardTitle id="attendance-history-heading">
            {t("self.history.title")}
          </CardTitle>
          <CardDescription>{t("self.history.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            noValidate
            onSubmit={onSubmit}
            aria-label={t("self.history.filtersLabel")}
          >
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start">
              <FormField
                htmlFor="attendance-history-from"
                label={t("self.history.fromLabel")}
                error={errors.from?.message}
              >
                <Input
                  id="attendance-history-from"
                  type="date"
                  aria-invalid={errors.from ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "attendance-history-from",
                    errors.from?.message,
                  )}
                  {...register("from")}
                />
              </FormField>
              <FormField
                htmlFor="attendance-history-to"
                label={t("self.history.toLabel")}
                error={errors.to?.message}
              >
                <Input
                  id="attendance-history-to"
                  type="date"
                  aria-invalid={errors.to ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "attendance-history-to",
                    errors.to?.message,
                  )}
                  {...register("to")}
                />
              </FormField>
              <div className="flex flex-wrap items-center gap-2 sm:pt-[1.625rem]">
                <Button type="submit">
                  <CalendarDays aria-hidden="true" />
                  {t("self.history.apply")}
                </Button>
                <Button type="button" variant="outline" onClick={handleClear}>
                  <X aria-hidden="true" />
                  {t("self.history.clear")}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(record) => record.id}
        isLoading={historyQuery.isLoading}
        caption={t("self.history.caption")}
        errorState={
          historyQuery.isError ? (
            <ErrorState
              title={t("self.history.errorTitle")}
              description={resolveAttendanceError(historyQuery.error, t)}
              onRetry={() => void historyQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          ) : undefined
        }
        emptyState={emptyState}
        footer={
          meta ? (
            <Pagination
              meta={meta}
              onPageChange={setPage}
              disabled={historyQuery.isFetching}
            />
          ) : undefined
        }
      />
    </section>
  );
}
