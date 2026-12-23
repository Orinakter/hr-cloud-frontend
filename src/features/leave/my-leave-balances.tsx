"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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
import { FormField } from "@/components/shared/form-field";
import { getMyLeaveBalances } from "@/lib/api/leave";
import { queryKeys } from "@/lib/queries/keys";
import { formatNumber } from "@/lib/utils/format";
import { getLeaveBalanceYears } from "./leave-config";
import { resolveLeaveError } from "./leave-errors";

function parseYearOption(value: string): number | null {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
}

export function MyLeaveBalances() {
  const t = useTranslations("leave");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const years = useMemo(
    () => getLeaveBalanceYears(new Date(currentYear, 0, 1)),
    [currentYear],
  );
  const [year, setYear] = useState(currentYear);

  const balancesQuery = useQuery({
    queryKey: queryKeys.leave.myBalances(year),
    queryFn: () => getMyLeaveBalances(year),
    retry: false,
    staleTime: 30_000,
  });

  const rows = balancesQuery.data?.data ?? [];
  const yearLabel = formatNumber(year, locale, { useGrouping: false });

  return (
    <section aria-labelledby="my-leave-balances-title" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="my-leave-balances-title"
            className="font-display text-lg font-semibold tracking-tight text-foreground"
          >
            {t("balances.title")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {t("balances.description")}
          </p>
        </div>
        <FormField
          htmlFor="leave-balance-year"
          label={t("balances.yearLabel")}
          className="w-full sm:w-40"
        >
          <Select
            value={String(year)}
            onValueChange={(value) => {
              const parsed = parseYearOption(value);
              if (parsed !== null) {
                setYear(parsed);
              }
            }}
          >
            <SelectTrigger id="leave-balance-year" aria-label={t("balances.yearLabel")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {years.map((optionYear) => (
                <SelectItem key={optionYear} value={String(optionYear)}>
                  {formatNumber(optionYear, locale, { useGrouping: false })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      </div>

      {balancesQuery.isLoading ? (
        <div
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          role="status"
          aria-live="polite"
        >
          <span className="sr-only">{t("balances.loading")}</span>
          {Array.from({ length: 3 }, (_, index) => (
            <Card key={index}>
              <CardContent className="space-y-3 p-5">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-2 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : balancesQuery.isError ? (
        <Card>
          <CardContent className="p-4">
            <ErrorState
              compact
              title={t("balances.errorTitle")}
              description={resolveLeaveError(balancesQuery.error, t, locale)}
              onRetry={() => void balancesQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          </CardContent>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            compact
            icon={CalendarDays}
            title={t("balances.emptyTitle", { year: yearLabel })}
            description={t("balances.emptyDescription")}
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((balance) => {
            const allocated = Math.max(balance.allocatedDays, 0);
            const usedPercent =
              allocated > 0
                ? Math.min(100, Math.round((balance.usedDays / allocated) * 100))
                : 0;
            const tone =
              balance.remainingDays <= 0 ? "danger" : usedPercent >= 80 ? "warning" : "success";
            return (
              <Card key={balance.id}>
                <CardContent className="flex flex-col gap-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-base font-semibold text-foreground">
                        {balance.leaveType.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {t("balances.typeYear", {
                          code: balance.leaveType.code,
                          year: formatNumber(balance.year, locale, { useGrouping: false }),
                        })}
                      </p>
                    </div>
                    <Badge variant="success">
                      {t("balances.daysValue", {
                        days: formatNumber(balance.remainingDays, locale),
                      })}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    <Progress
                      value={balance.usedDays}
                      max={Math.max(allocated, 1)}
                      tone={tone}
                      aria-label={t("balances.progressLabel", {
                        name: balance.leaveType.name,
                      })}
                    />
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {t("balances.usedPercent", {
                        percent: formatNumber(usedPercent, locale),
                      })}
                    </p>
                  </div>
                  <dl className="grid grid-cols-3 gap-2 border-t border-border pt-3">
                    <div className="min-w-0">
                      <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                        {t("balances.allocated")}
                      </dt>
                      <dd className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                        {formatNumber(balance.allocatedDays, locale)}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                        {t("balances.used")}
                      </dt>
                      <dd className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                        {formatNumber(balance.usedDays, locale)}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                        {t("balances.remaining")}
                      </dt>
                      <dd className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                        {formatNumber(balance.remainingDays, locale)}
                      </dd>
                    </div>
                  </dl>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
