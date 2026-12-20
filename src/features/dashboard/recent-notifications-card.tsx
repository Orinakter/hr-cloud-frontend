"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellOff, CheckCheck, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { getErrorMessage } from "@/lib/api/errors";
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/api/notifications";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { cn } from "@/lib/utils/cn";
import { formatRelativeTime } from "@/lib/utils/format";

const RECENT_PARAMS = { page: 1, limit: 6 } as const;

export function RecentNotificationsCard({ className }: { className?: string }) {
  const t = useTranslations("dashboard.notifications");
  const tShell = useTranslations("shell.notifications");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canRead = can(PERMISSIONS.NOTIFICATION_READ);

  const listQuery = useQuery({
    queryKey: queryKeys.notifications.list(RECENT_PARAMS),
    queryFn: () => getNotifications(RECENT_PARAMS),
    enabled: canRead,
    staleTime: 30_000,
  });

  const unreadQuery = useQuery({
    queryKey: queryKeys.notifications.unreadCount,
    queryFn: getUnreadNotificationCount,
    enabled: canRead,
    refetchInterval: 60_000,
  });

  function invalidateNotifications() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.unreadCount });
    void queryClient.invalidateQueries({ queryKey: ["notifications", "list"] });
  }

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      invalidateNotifications();
      toast.success(tShell("markedAllRead"));
    },
    onError: (error) => {
      toast.error(tShell("markReadFailed"), { description: getErrorMessage(error) });
    },
  });

  const markOneMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => {
      invalidateNotifications();
      toast.success(tShell("markedRead"));
    },
    onError: (error) => {
      toast.error(tShell("markReadFailed"), { description: getErrorMessage(error) });
    },
  });

  if (!canRead) {
    return null;
  }

  const unreadCount = unreadQuery.data?.unreadCount ?? 0;
  const notifications = listQuery.data?.data ?? [];

  return (
    <Card className={cn("flex min-w-0 flex-col", className)}>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription className="mt-1">
            {unreadCount > 0 ? t("unreadLabel", { count: unreadCount }) : t("description")}
          </CardDescription>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            disabled={unreadCount === 0 || markAllMutation.isPending}
            onClick={() => markAllMutation.mutate()}
          >
            {markAllMutation.isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <CheckCheck aria-hidden="true" />
            )}
            {markAllMutation.isPending ? tShell("markingAll") : tShell("markAllRead")}
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/notifications">{t("viewAll")}</Link>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex-1">
        {listQuery.isLoading ? (
          <div className="flex flex-col gap-3" role="status" aria-label={tCommon("loading")}>
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="flex flex-col gap-2">
                <Skeleton className="h-3.5 w-2/3" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-2.5 w-16" />
              </div>
            ))}
          </div>
        ) : listQuery.isError ? (
          <ErrorState
            compact
            title={t("errorTitle")}
            description={getErrorMessage(listQuery.error)}
            onRetry={() => void listQuery.refetch()}
            retryLabel={tCommon("retry")}
          />
        ) : notifications.length === 0 ? (
          <EmptyState
            compact
            icon={BellOff}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
          />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {notifications.map((notification) => (
              <li
                key={notification.id}
                className={cn(
                  "flex items-start gap-3 py-3 first:pt-0 last:pb-0",
                  !notification.isRead && "-mx-2 rounded-lg bg-primary-soft/40 px-2",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-1.5 size-2 shrink-0 rounded-full",
                    notification.isRead ? "bg-border-strong" : "bg-primary",
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "truncate text-sm text-foreground",
                      notification.isRead ? "font-medium" : "font-semibold",
                    )}
                  >
                    {notification.title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {notification.message}
                  </p>
                  <p className="mt-1 text-[11px] text-subtle-foreground">
                    {formatRelativeTime(notification.createdAt, locale)}
                  </p>
                </div>
                {!notification.isRead ? (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={tShell("markRead")}
                    title={tShell("markRead")}
                    disabled={markOneMutation.isPending}
                    onClick={() => markOneMutation.mutate(notification.id)}
                    className="shrink-0 text-muted-foreground hover:text-primary"
                  >
                    <CheckCheck aria-hidden="true" />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
