"use client";

import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock3,
  LogIn,
  LogOut,
  Loader2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { checkIn, checkOut } from "@/lib/api/attendance";
import { queryKeys } from "@/lib/queries/keys";
import { formatDateOnly, formatMinutes, formatTime } from "@/lib/utils/format";
import type { AttendanceRecord } from "@/types/api";
import {
  ATTENDANCE_STATUS_BADGE,
  ATTENDANCE_STATUS_KEYS,
} from "./attendance-config";
import {
  isAttendanceStateConflictError,
  resolveAttendanceError,
} from "./attendance-errors";

interface MetricTileProps {
  label: string;
  children: ReactNode;
}

function MetricTile({ label, children }: MetricTileProps) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-surface-secondary/50 p-3">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1.5 flex min-h-5 items-center text-sm font-semibold text-foreground tabular-nums">
        {children}
      </dd>
    </div>
  );
}

interface SelfAttendanceCheckCardProps {
  today: string;
  record: AttendanceRecord | null;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
}

export function SelfAttendanceCheckCard({
  today,
  record,
  isLoading,
  isError,
  error,
  onRetry,
}: SelfAttendanceCheckCardProps) {
  const t = useTranslations("attendance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);

  const checkInMutation = useMutation({
    mutationFn: checkIn,
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.attendance.all });
      toast.success(t("self.today.checkInSuccess"));
    },
    onError: (mutationError) => {
      const message = resolveAttendanceError(mutationError, t);
      setActionError(message);
      toast.error(message);
      if (isAttendanceStateConflictError(mutationError)) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.attendance.all });
      }
    },
  });

  const checkOutMutation = useMutation({
    mutationFn: checkOut,
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.attendance.all });
      toast.success(t("self.today.checkOutSuccess"));
    },
    onError: (mutationError) => {
      const message = resolveAttendanceError(mutationError, t);
      setActionError(message);
      toast.error(message);
      if (isAttendanceStateConflictError(mutationError)) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.attendance.all });
      }
    },
  });

  const isSubmitting = checkInMutation.isPending || checkOutMutation.isPending;
  const hasCheckedIn = Boolean(record?.checkInAt);
  const hasCheckedOut = Boolean(record?.checkOutAt);
  const showCheckIn = !hasCheckedIn;
  const showCheckOut = hasCheckedIn && !hasCheckedOut;

  const shiftLabel = record?.shift
    ? `${record.shift.name} · ${t("self.today.shiftRange", {
        start: formatTime(record.shift.startTime, locale),
        end: formatTime(record.shift.endTime, locale),
      })}`
    : null;

  return (
    <Card role="region" aria-labelledby="attendance-today-heading">
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <CardTitle id="attendance-today-heading">{t("self.today.title")}</CardTitle>
          <CardDescription className="mt-1">
            {t("self.today.description", { date: formatDateOnly(today, locale) })}
          </CardDescription>
          {!isLoading && !isError && shiftLabel ? (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {t("self.today.shiftLabel")}: {shiftLabel}
              </span>
            </p>
          ) : null}
        </div>
        {!isLoading && !isError ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {showCheckIn ? (
              <Button
                onClick={() => {
                  setActionError(null);
                  checkInMutation.mutate();
                }}
                disabled={isSubmitting}
                aria-busy={checkInMutation.isPending || undefined}
              >
                {checkInMutation.isPending ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <LogIn aria-hidden="true" />
                )}
                {checkInMutation.isPending
                  ? t("self.today.checkingIn")
                  : t("self.today.checkInAction")}
              </Button>
            ) : showCheckOut ? (
              <Button
                onClick={() => {
                  setActionError(null);
                  checkOutMutation.mutate();
                }}
                disabled={isSubmitting}
                aria-busy={checkOutMutation.isPending || undefined}
              >
                {checkOutMutation.isPending ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <LogOut aria-hidden="true" />
                )}
                {checkOutMutation.isPending
                  ? t("self.today.checkingOut")
                  : t("self.today.checkOutAction")}
              </Button>
            ) : (
              <Badge variant="success" size="lg">
                <CheckCircle2 aria-hidden="true" />
                {t("self.today.dayComplete")}
              </Badge>
            )}
          </div>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {actionError ? (
          <Alert tone="danger">
            <AlertTitle>{t("self.today.actionErrorTitle")}</AlertTitle>
            <AlertDescription>{actionError}</AlertDescription>
          </Alert>
        ) : null}

        {isLoading ? (
          <div
            role="status"
            aria-live="polite"
            aria-label={t("self.today.loading")}
            className="grid grid-cols-2 gap-3 lg:grid-cols-5"
          >
            {Array.from({ length: 5 }, (_, index) => (
              <div
                key={index}
                className="rounded-lg border border-border bg-surface-secondary/40 p-3"
              >
                <Skeleton className="h-3 w-16" />
                <Skeleton className="mt-2 h-5 w-20" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            compact
            title={t("self.today.loadErrorTitle")}
            description={resolveAttendanceError(error, t)}
            onRetry={onRetry}
            retryLabel={tCommon("retry")}
          />
        ) : (
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <MetricTile label={t("self.today.statusLabel")}>
              {record ? (
                <Badge variant={ATTENDANCE_STATUS_BADGE[record.status]}>
                  {t(ATTENDANCE_STATUS_KEYS[record.status])}
                </Badge>
              ) : (
                <span className="text-sm font-medium text-muted-foreground">
                  {t("self.today.notCheckedIn")}
                </span>
              )}
            </MetricTile>
            <MetricTile label={t("self.today.checkInLabel")}>
              {record?.checkInAt ? (
                formatTime(record.checkInAt, locale)
              ) : (
                <span className="text-sm font-medium text-muted-foreground">
                  {t("self.today.notYet")}
                </span>
              )}
            </MetricTile>
            <MetricTile label={t("self.today.checkOutLabel")}>
              {record?.checkOutAt ? (
                formatTime(record.checkOutAt, locale)
              ) : (
                <span className="text-sm font-medium text-muted-foreground">
                  {t("self.today.notYet")}
                </span>
              )}
            </MetricTile>
            <MetricTile label={t("self.today.workedLabel")}>
              {record && record.workedMinutes !== null ? (
                formatMinutes(record.workedMinutes)
              ) : (
                <span className="text-sm font-medium text-muted-foreground">
                  {t("self.today.notYet")}
                </span>
              )}
            </MetricTile>
            <MetricTile label={t("self.today.lateLabel")}>
              {record ? (
                record.lateMinutes > 0 ? (
                  <span className="text-warning-strong">
                    {formatMinutes(record.lateMinutes)}
                  </span>
                ) : (
                  <span className="text-sm font-medium text-muted-foreground">
                    {t("self.today.onTime")}
                  </span>
                )
              ) : (
                <span className="text-sm font-medium text-muted-foreground">
                  {t("self.today.notYet")}
                </span>
              )}
            </MetricTile>
          </dl>
        )}
      </CardContent>
    </Card>
  );
}
