"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, CheckCheck, Loader2, RotateCcw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { getErrorMessage } from "@/lib/api/errors";
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/api/notifications";
import { useAuth } from "@/lib/auth/auth-context";
import { queryKeys } from "@/lib/queries/keys";
import { cn } from "@/lib/utils/cn";
import { formatRelativeTime } from "@/lib/utils/format";

const RECENT_LIMIT = 6;
const RECENT_PARAMS = { page: 1, limit: RECENT_LIMIT };

export function NotificationsMenu() {
  const t = useTranslations("shell.notifications");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);

  const unreadQuery = useQuery({
    queryKey: queryKeys.notifications.unreadCount,
    queryFn: getUnreadNotificationCount,
    enabled: isAuthenticated,
    refetchInterval: 60_000,
  });

  const listQuery = useQuery({
    queryKey: queryKeys.notifications.list(RECENT_PARAMS),
    queryFn: () => getNotifications(RECENT_PARAMS),
    enabled: isAuthenticated && open,
  });

  function invalidateNotifications() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.unreadCount });
    void queryClient.invalidateQueries({ queryKey: ["notifications", "list"] });
  }

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      invalidateNotifications();
      toast.success(t("markedAllRead"));
    },
    onError: (error) => {
      toast.error(t("markReadFailed"), { description: getErrorMessage(error) });
    },
  });

  const markOneMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => {
      invalidateNotifications();
      toast.success(t("markedRead"));
    },
    onError: (error) => {
      toast.error(t("markReadFailed"), { description: getErrorMessage(error) });
    },
  });

  const unreadCount = unreadQuery.data?.unreadCount ?? 0;
  const badgeLabel = unreadCount > 99 ? "99+" : `${unreadCount}`;
  const recent = listQuery.data?.data ?? [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={
            unreadCount > 0
              ? `${t("label")} — ${t("unreadCount", { count: unreadCount })}`
              : t("label")
          }
          className="relative text-muted-foreground hover:text-foreground"
        >
          <Bell aria-hidden="true" />
          {unreadCount > 0 ? (
            <span
              aria-hidden="true"
              className="absolute right-1.5 top-1.5 flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-4 text-danger-foreground ring-2 ring-background"
            >
              {badgeLabel}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[min(23rem,calc(100vw-1.5rem))] p-0"
        aria-label={t("label")}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold text-foreground">{t("label")}</p>
            <p className="text-xs text-muted-foreground">
              {unreadCount > 0 ? t("unread", { count: unreadCount }) : t("emptyTitle")}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0 text-xs"
            disabled={unreadCount === 0 || markAllMutation.isPending}
            onClick={() => markAllMutation.mutate()}
          >
            {markAllMutation.isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <CheckCheck aria-hidden="true" />
            )}
            {markAllMutation.isPending ? t("markingAll") : t("markAllRead")}
          </Button>
        </div>

        <div className="app-scrollbar max-h-[22rem] overflow-y-auto">
          {listQuery.isLoading ? (
            <div className="flex flex-col gap-1 p-2" role="status" aria-label={tCommon("loading")}>
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="flex flex-col gap-2 rounded-lg p-3">
                  <Skeleton className="h-3.5 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-2.5 w-20" />
                </div>
              ))}
            </div>
          ) : listQuery.isError ? (
            <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
              <p className="text-sm font-medium text-foreground">{t("errorTitle")}</p>
              <p className="text-xs text-muted-foreground">{getErrorMessage(listQuery.error)}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void listQuery.refetch()}
              >
                <RotateCcw aria-hidden="true" />
                {tCommon("retry")}
              </Button>
            </div>
          ) : recent.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-10 text-center">
              <div className="mb-3 flex size-11 items-center justify-center rounded-xl border border-border bg-surface-secondary text-muted-foreground">
                <BellOff className="size-5" aria-hidden="true" />
              </div>
              <p className="font-display text-sm font-semibold text-foreground">
                {t("emptyTitle")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{t("emptyDescription")}</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-0.5 p-1.5">
              {recent.map((notification) => (
                <li
                  key={notification.id}
                  className={cn(
                    "group flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors",
                    notification.isRead ? "bg-transparent" : "bg-primary-soft/50",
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
                      aria-label={t("markRead")}
                      title={t("markRead")}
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
        </div>

        <div className="border-t border-border p-1.5">
          <Button asChild variant="ghost" size="sm" className="w-full justify-center">
            <Link href="/notifications" onClick={() => setOpen(false)}>
              {t("viewAll")}
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
