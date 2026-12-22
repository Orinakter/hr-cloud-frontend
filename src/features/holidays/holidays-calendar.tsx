"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { getWeekdayLabel, WEEKDAYS } from "@/features/onboarding/onboarding-config";
import { getHolidays, type HolidayListQuery } from "@/lib/api/shifts-holidays";
import { queryKeys } from "@/lib/queries/keys";
import { cn } from "@/lib/utils/cn";
import { formatDateOnly, formatMonthYear } from "@/lib/utils/format";
import {
  buildHolidayCalendarCells,
  currentHolidayCalendarMonth,
  getHolidayMonthRange,
  groupHolidaysByDate,
  shiftHolidayCalendarMonth,
  type HolidayCalendarCell,
  type HolidayCalendarMonth,
} from "./holiday-calendar-utils";
import { resolveHolidayError } from "./holiday-errors";

function CalendarLoading({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="space-y-2">
      <span className="sr-only">{label}</span>
      <div className="grid grid-cols-7 gap-1.5" aria-hidden="true">
        {Array.from({ length: 28 }, (_, index) => (
          <Skeleton key={index} className="h-10 w-full rounded-lg sm:h-16" />
        ))}
      </div>
    </div>
  );
}

function splitWeeks(cells: readonly HolidayCalendarCell[]): HolidayCalendarCell[][] {
  const weeks: HolidayCalendarCell[][] = [];
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7));
  }
  return weeks;
}

export function HolidaysCalendar() {
  const t = useTranslations("holidays");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const [visibleMonth, setVisibleMonth] = useState<HolidayCalendarMonth>(() =>
    currentHolidayCalendarMonth(),
  );

  const range = useMemo(
    () => getHolidayMonthRange(visibleMonth.year, visibleMonth.month),
    [visibleMonth],
  );

  const queryParams = useMemo<HolidayListQuery>(
    () => ({
      page: 1,
      limit: 100,
      from: range.from,
      to: range.to,
      sortOrder: "asc",
    }),
    [range],
  );

  const calendarQuery = useQuery({
    queryKey: queryKeys.holidays.calendar({
      year: visibleMonth.year,
      month: visibleMonth.month,
    }),
    queryFn: () => getHolidays(queryParams),
    retry: false,
    staleTime: 60_000,
  });

  const cells = useMemo(
    () => buildHolidayCalendarCells(visibleMonth.year, visibleMonth.month),
    [visibleMonth],
  );
  const weeks = useMemo(() => splitWeeks(cells), [cells]);

  const monthHolidays = useMemo(() => {
    const data = calendarQuery.data?.data ?? [];
    return data.filter(
      (holiday) => holiday.date >= range.from && holiday.date <= range.to,
    );
  }, [calendarQuery.data, range]);

  const holidaysByDate = useMemo(
    () => groupHolidaysByDate(monthHolidays),
    [monthHolidays],
  );

  const monthLabel = formatMonthYear(visibleMonth.year, visibleMonth.month, locale, {
    month: "long",
  });
  const todayMonth = currentHolidayCalendarMonth();
  const isViewingCurrentMonth =
    visibleMonth.year === todayMonth.year && visibleMonth.month === todayMonth.month;

  function moveMonth(delta: number) {
    setVisibleMonth((current) => shiftHolidayCalendarMonth(current, delta));
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <CalendarDays className="size-4 text-primary" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
                {t("calendar.title")}
              </h2>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {t("calendar.description")}
            </p>
          </div>
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label={t("calendar.controlsLabel")}
          >
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => moveMonth(-1)}
              aria-label={t("calendar.previousMonth")}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <h3
              className="min-w-32 text-center font-display text-sm font-semibold tracking-tight text-foreground sm:min-w-36"
              aria-live="polite"
            >
              {monthLabel}
            </h3>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => moveMonth(1)}
              aria-label={t("calendar.nextMonth")}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setVisibleMonth(currentHolidayCalendarMonth())}
              disabled={isViewingCurrentMonth}
            >
              {t("calendar.today")}
            </Button>
          </div>
        </div>

        {calendarQuery.isLoading ? (
          <CalendarLoading label={t("calendar.loading")} />
        ) : calendarQuery.isError ? (
          <ErrorState
            compact
            title={t("calendar.errorTitle")}
            description={resolveHolidayError(calendarQuery.error, t)}
            onRetry={() => void calendarQuery.refetch()}
            retryLabel={tCommon("retry")}
          />
        ) : (
          <>
            <div className="overflow-hidden rounded-lg border border-border">
              <table
                className="w-full table-fixed border-collapse"
                aria-label={t("calendar.gridLabel", { month: monthLabel })}
              >
                <thead>
                  <tr>
                    {WEEKDAYS.map((day) => (
                      <th
                        key={day}
                        scope="col"
                        abbr={getWeekdayLabel(day, locale, "long")}
                        className="border border-border/70 bg-surface-secondary/60 px-1 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                      >
                        {getWeekdayLabel(day, locale)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {weeks.map((week) => (
                    <tr key={week[0]?.date ?? "week"}>
                      {week.map((cell) => {
                        const dayHolidays = holidaysByDate.get(cell.date) ?? [];
                        return (
                          <td
                            key={cell.date}
                            aria-current={cell.isToday ? "date" : undefined}
                            className={cn(
                              "border border-border/70 align-top",
                              cell.isCurrentMonth
                                ? "bg-surface"
                                : "bg-surface-secondary/40",
                            )}
                          >
                            <div className="flex min-h-14 min-w-0 flex-col gap-1 p-1 sm:min-h-20 sm:p-1.5">
                              <span
                                className={cn(
                                  "inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                                  cell.isToday
                                    ? "bg-primary text-primary-foreground"
                                    : cell.isCurrentMonth
                                      ? "text-foreground"
                                      : "text-subtle-foreground",
                                )}
                              >
                                {cell.day}
                              </span>
                              {dayHolidays.length > 0 ? (
                                <div className="flex min-w-0 flex-col gap-0.5">
                                  <div
                                    className="flex flex-wrap gap-0.5 sm:hidden"
                                    aria-hidden="true"
                                  >
                                    {dayHolidays.slice(0, 3).map((holiday) => (
                                      <span
                                        key={holiday.id}
                                        className={cn(
                                          "size-1.5 rounded-full",
                                          holiday.isOptional ? "bg-warning" : "bg-primary",
                                        )}
                                      />
                                    ))}
                                  </div>
                                  <ul className="hidden min-w-0 flex-col gap-0.5 sm:flex">
                                    {dayHolidays.map((holiday) => (
                                      <li
                                        key={holiday.id}
                                        title={
                                          holiday.isOptional
                                            ? `${holiday.name} · ${t("directory.type.optional")}`
                                            : holiday.name
                                        }
                                        className={cn(
                                          "truncate rounded px-1 py-0.5 text-[10px] font-semibold leading-tight",
                                          holiday.isOptional
                                            ? "bg-warning-subtle text-warning-strong"
                                            : "bg-primary-soft text-primary",
                                        )}
                                      >
                                        {holiday.name}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ) : null}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {monthHolidays.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("calendar.emptyMonth")}</p>
            ) : (
              <div className="sm:hidden">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("calendar.mobileListLabel", { month: monthLabel })}
                </h4>
                <ul className="mt-2 flex flex-col gap-2">
                  {monthHolidays.map((holiday) => (
                    <li
                      key={holiday.id}
                      className="flex items-start justify-between gap-3 rounded-lg border border-border bg-surface-secondary/40 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {holiday.name}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                          {formatDateOnly(holiday.date, locale)}
                        </p>
                      </div>
                      <Badge
                        variant={holiday.isOptional ? "warning" : "default"}
                        size="sm"
                      >
                        {holiday.isOptional
                          ? t("directory.type.optional")
                          : t("directory.type.public")}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
