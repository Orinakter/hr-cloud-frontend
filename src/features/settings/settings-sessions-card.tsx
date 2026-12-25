"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Globe2, LogOut, MonitorSmartphone, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { getSessions, revokeSession } from "@/lib/api/auth";
import { useAuth } from "@/lib/auth/auth-context";
import { queryKeys } from "@/lib/queries/keys";
import { formatDateTime } from "@/lib/utils/format";
import type { SessionInfo } from "@/types/api";
import { resolveSettingsError } from "./settings-errors";
import { resolveSessionDevice } from "./settings-utils";

export function SettingsSessionsCard() {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { logout } = useAuth();
  const [revokeTarget, setRevokeTarget] = useState<SessionInfo | null>(null);
  const [signOutCurrentOpen, setSignOutCurrentOpen] = useState(false);
  const [signOutAllOpen, setSignOutAllOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const sessionsQuery = useQuery({
    queryKey: queryKeys.auth.sessions,
    queryFn: getSessions,
    retry: false,
    staleTime: 30_000,
  });

  const revokeMutation = useMutation({
    mutationFn: (familyId: string) => revokeSession(familyId),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.auth.sessions });
      toast.success(t("profile.sessions.revoked"));
    },
  });

  async function handleRevoke() {
    if (!revokeTarget) {
      return;
    }
    setActionError(null);
    try {
      await revokeMutation.mutateAsync(revokeTarget.id);
    } catch (error) {
      const message = resolveSettingsError(error, t);
      setActionError(message);
      toast.error(message);
      throw error;
    }
  }

  async function handleSignOutCurrent() {
    await logout();
  }

  async function handleSignOutAll() {
    await logout(true);
  }

  const sessions = sessionsQuery.data ?? [];
  const revokeDevice = resolveSessionDevice(
    revokeTarget?.userAgent ?? null,
    t("profile.sessions.unknownDevice"),
  );

  return (
    <Card>
      <CardContent className="space-y-5 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-teal/12 text-brand-teal-ink dark:bg-brand-teal/20"
            >
              <MonitorSmartphone className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
                {t("profile.sessions.title")}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {t("profile.sessions.description")}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0 self-start text-danger-strong hover:bg-danger-subtle"
            onClick={() => setSignOutAllOpen(true)}
          >
            <LogOut aria-hidden="true" />
            {t("profile.sessions.signOutAll")}
          </Button>
        </div>

        {actionError ? (
          <Alert tone="danger">
            <AlertTitle>{t("profile.sessions.revokeErrorTitle")}</AlertTitle>
            <AlertDescription>{actionError}</AlertDescription>
          </Alert>
        ) : null}

        {sessionsQuery.isLoading ? (
          <div className="space-y-3" role="status" aria-live="polite">
            <span className="sr-only">{t("profile.sessions.loading")}</span>
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="flex flex-col gap-3 rounded-lg border border-border p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
                <Skeleton className="h-3 w-full max-w-sm" />
                <Skeleton className="h-8 w-28" />
              </div>
            ))}
          </div>
        ) : sessionsQuery.isError ? (
          <ErrorState
            compact
            title={t("profile.sessions.errorTitle")}
            description={
              sessionsQuery.error
                ? resolveSettingsError(sessionsQuery.error, t)
                : t("errors.generic")
            }
            onRetry={() => void sessionsQuery.refetch()}
            retryLabel={tCommon("retry")}
          />
        ) : sessions.length === 0 ? (
          <EmptyState
            compact
            icon={MonitorSmartphone}
            title={t("profile.sessions.emptyTitle")}
            description={t("profile.sessions.emptyDescription")}
          />
        ) : (
          <ul className="space-y-3">
            {sessions.map((session) => {
              const device = resolveSessionDevice(
                session.userAgent,
                t("profile.sessions.unknownDevice"),
              );
              return (
                <li
                  key={session.id}
                  className="flex flex-col gap-3 rounded-lg border border-border bg-surface-secondary/30 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="min-w-0 break-words text-sm font-semibold text-foreground">
                      {device}
                    </p>
                    {session.current ? (
                      <Badge variant="info">{t("profile.sessions.currentBadge")}</Badge>
                    ) : null}
                  </div>
                  <dl className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                    <div className="flex items-center gap-1.5">
                      <Globe2 className="size-3.5 shrink-0" aria-hidden="true" />
                      <dt className="sr-only">{t("profile.sessions.unknownIp")}</dt>
                      <dd className="truncate">
                        {session.ip ?? t("profile.sessions.unknownIp")}
                      </dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                      <dt>{t("profile.sessions.signedInLabel")}</dt>
                      <dd className="text-foreground">
                        {formatDateTime(session.createdAt, locale)}
                      </dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                      <dt>{t("profile.sessions.expiresLabel")}</dt>
                      <dd className="text-foreground">
                        {formatDateTime(session.expiresAt, locale)}
                      </dd>
                    </div>
                  </dl>
                  {session.current ? (
                    <div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-danger-strong hover:bg-danger-subtle"
                        onClick={() => setSignOutCurrentOpen(true)}
                      >
                        <LogOut aria-hidden="true" />
                        {t("profile.sessions.signOutCurrent")}
                      </Button>
                    </div>
                  ) : (
                    <div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-danger-strong hover:bg-danger-subtle"
                        aria-label={t("profile.sessions.revokeAria", {
                          device,
                        })}
                        onClick={() => {
                          setActionError(null);
                          setRevokeTarget(session);
                        }}
                      >
                        <Trash2 aria-hidden="true" />
                        {t("profile.sessions.revoke")}
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      <ConfirmDialog
        open={revokeTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRevokeTarget(null);
          }
        }}
        title={t("profile.sessions.revokeTitle")}
        description={t("profile.sessions.revokeDescription", {
          device: revokeDevice,
        })}
        confirmLabel={t("profile.sessions.revokeConfirm")}
        cancelLabel={tCommon("cancel")}
        workingLabel={t("profile.sessions.revokeWorking")}
        onConfirm={handleRevoke}
      />

      <ConfirmDialog
        open={signOutCurrentOpen}
        onOpenChange={setSignOutCurrentOpen}
        title={t("profile.sessions.signOutCurrentTitle")}
        description={t("profile.sessions.signOutCurrentDescription")}
        confirmLabel={t("profile.sessions.signOutCurrentConfirm")}
        cancelLabel={tCommon("cancel")}
        workingLabel={t("profile.sessions.signOutCurrentWorking")}
        onConfirm={handleSignOutCurrent}
      />

      <ConfirmDialog
        open={signOutAllOpen}
        onOpenChange={setSignOutAllOpen}
        title={t("profile.sessions.signOutAllTitle")}
        description={t("profile.sessions.signOutAllDescription")}
        confirmLabel={t("profile.sessions.signOutAllConfirm")}
        cancelLabel={tCommon("cancel")}
        workingLabel={t("profile.sessions.signOutAllWorking")}
        onConfirm={handleSignOutAll}
      />
    </Card>
  );
}
