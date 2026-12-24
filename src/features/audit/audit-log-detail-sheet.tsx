"use client";

import { useQuery } from "@tanstack/react-query";
import { ScrollText, ShieldAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import {
  isApiError,
  isFeatureUnavailableError,
  isForbiddenError,
} from "@/lib/api/errors";
import { getAuditLog } from "@/lib/api/audit-logs";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS, ROLE_LABEL_KEYS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate } from "@/lib/utils/format";
import { resolveAuditLogError } from "./audit-errors";
import { formatAuditMetadata } from "./audit-utils";

function AuditLogDetailContent({ auditLogId }: { auditLogId: string }) {
  const t = useTranslations("auditLogs");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();
  const {
    overview,
    hasFeature,
    isLoading: subscriptionLoading,
  } = useSubscription();

  const canRead = can(PERMISSIONS.AUDIT_READ);
  const featureAllowed = !overview || hasFeature("audit_logs");
  const enabled =
    Boolean(auditLogId) &&
    canRead &&
    !subscriptionLoading &&
    featureAllowed;

  const auditLogQuery = useQuery({
    queryKey: queryKeys.auditLogs.detail(auditLogId),
    queryFn: () => getAuditLog(auditLogId),
    enabled,
    retry: false,
    staleTime: 15_000,
  });

  if (auditLogQuery.isLoading) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("detail.title")}</SheetTitle>
          <SheetDescription>{t("detail.description")}</SheetDescription>
        </SheetHeader>
        <SheetBody
          className="space-y-4 overflow-y-auto"
          role="status"
          aria-live="polite"
        >
          <span className="sr-only">{t("detail.loading")}</span>
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-7 w-32 rounded-full" />
            <Skeleton className="h-7 w-24 rounded-full" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-16 w-full rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-40 w-full rounded-xl" />
        </SheetBody>
      </>
    );
  }

  if (auditLogQuery.isError || !auditLogQuery.data) {
    const error = auditLogQuery.error;
    const notFound =
      isApiError(error) &&
      (error.code === "AUDIT_LOG_NOT_FOUND" || error.status === 404);
    const featureUnavailable = isFeatureUnavailableError(error);
    const forbidden = isForbiddenError(error);

    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("detail.title")}</SheetTitle>
          <SheetDescription>{t("detail.description")}</SheetDescription>
        </SheetHeader>
        <SheetBody className="overflow-y-auto">
          {notFound ? (
            <EmptyState
              icon={ScrollText}
              title={t("detail.notFoundTitle")}
              description={t("detail.notFoundDescription")}
            />
          ) : featureUnavailable ? (
            <EmptyState
              icon={ShieldAlert}
              title={t("access.featureTitle")}
              description={t("access.featureDescription")}
              action={
                <Button asChild variant="outline">
                  <Link href="/settings/subscription">
                    {t("access.featureAction")}
                  </Link>
                </Button>
              }
            />
          ) : forbidden ? (
            <EmptyState
              icon={ShieldAlert}
              title={t("access.title")}
              description={t("access.description")}
            />
          ) : (
            <ErrorState
              title={t("detail.errorTitle")}
              description={
                error
                  ? resolveAuditLogError(error, t)
                  : t("errors.generic")
              }
              onRetry={() => void auditLogQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          )}
        </SheetBody>
      </>
    );
  }

  const log = auditLogQuery.data;
  const metadataText = formatAuditMetadata(log.metadata);
  const notAvailable = t("detail.notAvailable");
  const actorRole = log.actor ? tCommon(ROLE_LABEL_KEYS[log.actor.role]) : null;

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t("detail.title")}</SheetTitle>
        <SheetDescription>{t("detail.description")}</SheetDescription>
      </SheetHeader>
      <SheetBody className="space-y-6 overflow-y-auto">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="info" size="lg" className="font-mono">
            {log.action}
          </Badge>
          <Badge variant="outline" size="lg">
            {log.entityType}
          </Badge>
        </div>

        <section
          aria-labelledby="audit-log-summary-title"
          className="space-y-4"
        >
          <h2
            id="audit-log-summary-title"
            className="font-display text-base font-semibold tracking-tight text-foreground"
          >
            {t("detail.summaryTitle")}
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.action")}
              </dt>
              <dd className="mt-1 break-words text-sm font-medium text-foreground">
                {log.action}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.createdAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium tabular-nums text-foreground">
                {formatDate(log.createdAt, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.entityType")}
              </dt>
              <dd className="mt-1 break-words text-sm font-medium text-foreground">
                {log.entityType}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.entityId")}
              </dt>
              <dd className="mt-1 break-all text-sm font-medium text-foreground">
                {log.entityId ?? notAvailable}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.actor")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {log.actor ? (
                  <>
                    <span className="block break-words">{log.actor.name}</span>
                    <span className="block break-all text-xs text-muted-foreground">
                      {log.actor.email}
                    </span>
                    {actorRole ? (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {actorRole}
                      </span>
                    ) : null}
                  </>
                ) : (
                  <span>{log.actorUserId ?? t("directory.systemActor")}</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.actorUserId")}
              </dt>
              <dd className="mt-1 break-all text-sm font-medium text-foreground">
                {log.actorUserId ?? notAvailable}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.ip")}
              </dt>
              <dd className="mt-1 break-all text-sm font-medium tabular-nums text-foreground">
                {log.ip ?? notAvailable}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.userAgent")}
              </dt>
              <dd className="mt-1 break-words text-sm font-medium text-foreground">
                {log.userAgent ?? notAvailable}
              </dd>
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="audit-log-metadata-title"
          className="space-y-3 border-t border-border pt-5"
        >
          <h2
            id="audit-log-metadata-title"
            className="font-display text-base font-semibold tracking-tight text-foreground"
          >
            {t("detail.metadataTitle")}
          </h2>
          {metadataText ? (
            <pre
              aria-label={t("detail.metadataLabel")}
              className="app-scrollbar max-h-[24rem] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-surface-secondary p-4 font-mono text-xs leading-relaxed text-foreground"
            >
              {metadataText}
            </pre>
          ) : (
            <p className="rounded-xl border border-border bg-surface-secondary p-4 text-sm text-muted-foreground">
              {t("detail.noMetadata")}
            </p>
          )}
        </section>
      </SheetBody>
    </>
  );
}

interface AuditLogDetailSheetProps {
  auditLogId: string | null;
  onOpenChange: (open: boolean) => void;
}

export function AuditLogDetailSheet({
  auditLogId,
  onOpenChange,
}: AuditLogDetailSheetProps) {
  return (
    <Sheet open={auditLogId !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-2xl">
        {auditLogId ? (
          <AuditLogDetailContent key={auditLogId} auditLogId={auditLogId} />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
