"use client";

import {
  AlertCircle,
  AlertTriangle,
  Clock,
  CreditCard,
  ExternalLink,
  Loader2,
  PauseCircle,
  PlayCircle,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateOnly } from "@/lib/utils/format";
import type { SubscriptionOverview } from "@/types/api";
import {
  getStatusBadgeVariant,
  hasActivePaidSubscription,
  isPortalAvailable,
  reasonTranslationKey,
} from "./billing-config";

interface BillingOverviewCardProps {
  overview: SubscriptionOverview;
  canManage: boolean;
  isPortalPending: boolean;
  isCancelPending: boolean;
  isResumePending: boolean;
  onManagePortal: () => void;
  onCancelRequest: () => void;
  onResume: () => void;
}

export function BillingOverviewCard({
  overview,
  canManage,
  isPortalPending,
  isCancelPending,
  isResumePending,
  onManagePortal,
  onCancelRequest,
  onResume,
}: BillingOverviewCardProps) {
  const t = useTranslations("subscription");
  const locale = useLocale();

  const subscription = overview.subscription;
  const activePaid = hasActivePaidSubscription(overview);
  const portalAvailable = isPortalAvailable(overview);
  const canceling = activePaid && subscription?.cancelAtPeriodEnd === true;

  const periodStart = subscription?.currentPeriodStart
    ? formatDateOnly(subscription.currentPeriodStart, locale)
    : null;
  const periodEnd = subscription?.currentPeriodEnd
    ? formatDateOnly(subscription.currentPeriodEnd, locale)
    : null;
  const periodValue =
    periodStart && periodEnd
      ? t("overview.periodValue", { start: periodStart, end: periodEnd })
      : periodStart ?? periodEnd ?? t("overview.noPeriod");

  const cycleLabel = subscription?.billingCycle
    ? t(`overview.cycles.${subscription.billingCycle}`)
    : t("overview.cycles.NONE");
  const cancelDate = periodEnd ?? t("overview.periodEndUnknown");
  const trialDate = subscription?.trialEndsAt
    ? formatDateOnly(subscription.trialEndsAt, locale)
    : t("overview.periodEndUnknown");
  const anyPending = isPortalPending || isCancelPending || isResumePending;

  return (
    <Card>
      <CardContent className="space-y-5 p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-warning-subtle text-warning-strong"
            >
              <CreditCard className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
                {t("overview.title")}
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {t("overview.description")}
              </p>
            </div>
          </div>

          {canManage && (portalAvailable || activePaid) ? (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {portalAvailable ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onManagePortal}
                  disabled={anyPending}
                  aria-busy={isPortalPending || undefined}
                >
                  {isPortalPending ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <ExternalLink aria-hidden="true" />
                  )}
                  {t("overview.actions.portal")}
                </Button>
              ) : null}
              {activePaid && !canceling ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-danger-strong hover:bg-danger-subtle"
                  onClick={onCancelRequest}
                  disabled={anyPending}
                  aria-busy={isCancelPending || undefined}
                >
                  {isCancelPending ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <PauseCircle aria-hidden="true" />
                  )}
                  {t("overview.actions.cancel")}
                </Button>
              ) : null}
              {activePaid && canceling ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={onResume}
                  disabled={anyPending}
                  aria-busy={isResumePending || undefined}
                >
                  {isResumePending ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <PlayCircle aria-hidden="true" />
                  )}
                  {t("overview.actions.resume")}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        {!canManage ? (
          <Alert tone="neutral">
            <AlertCircle aria-hidden="true" />
            <AlertDescription>{t("overview.readOnly")}</AlertDescription>
          </Alert>
        ) : null}

        {overview.fallbackToFree ? (
          <Alert tone="warning">
            <AlertTriangle aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              <AlertTitle>{t("overview.fallbackNoticeTitle")}</AlertTitle>
              <AlertDescription>{t("overview.fallbackNoticeDescription")}</AlertDescription>
            </div>
          </Alert>
        ) : null}

        {canceling ? (
          <Alert tone="warning">
            <AlertTriangle aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              <AlertTitle>{t("overview.cancelScheduledTitle")}</AlertTitle>
              <AlertDescription>
                {t("overview.cancelScheduledDescription", { date: cancelDate })}
              </AlertDescription>
            </div>
          </Alert>
        ) : null}

        {subscription?.status === "PAST_DUE" && !overview.fallbackToFree ? (
          <Alert tone="warning">
            <AlertTriangle aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              <AlertTitle>{t("overview.pastDueTitle")}</AlertTitle>
              <AlertDescription>{t("overview.pastDueDescription")}</AlertDescription>
            </div>
          </Alert>
        ) : null}

        {overview.reason === "TRIALING" ? (
          <Alert tone="info">
            <Clock aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              <AlertTitle>{t("overview.trialNoticeTitle")}</AlertTitle>
              <AlertDescription>
                {t("overview.trialNoticeDescription", { date: trialDate })}
              </AlertDescription>
            </div>
          </Alert>
        ) : null}

        <dl className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t("overview.planLabel")}
            </dt>
            <dd className="mt-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-lg font-semibold tracking-tight text-foreground">
                  {overview.plan.name}
                </span>
                <Badge variant="muted" size="sm" className="uppercase tracking-wide">
                  {overview.plan.code}
                </Badge>
                {overview.fallbackToFree ? (
                  <Badge variant="warning" size="sm">
                    {t("overview.reasons.FALLBACK_FREE")}
                  </Badge>
                ) : null}
              </div>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {overview.plan.description}
              </p>
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t("overview.statusLabel")}
            </dt>
            <dd className="mt-1.5 flex flex-wrap items-center gap-2">
              {subscription ? (
                <Badge variant={getStatusBadgeVariant(subscription.status)}>
                  {t(`overview.status.${subscription.status}`)}
                </Badge>
              ) : (
                <Badge variant="muted">{t("overview.statusNone")}</Badge>
              )}
              <span className="text-xs text-muted-foreground">
                {t(reasonTranslationKey(overview.reason))}
              </span>
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t("overview.cycleLabel")}
            </dt>
            <dd className="mt-1.5 text-sm font-medium text-foreground">{cycleLabel}</dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t("overview.currencyLabel")}
            </dt>
            <dd className="mt-1.5 text-sm font-medium text-foreground">
              {subscription?.currency ?? "—"}
            </dd>
          </div>

          <div className="sm:col-span-2">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t("overview.periodLabel")}
            </dt>
            <dd className="mt-1.5 text-sm font-medium text-foreground tabular-nums">
              {periodValue}
            </dd>
          </div>

          {subscription?.trialEndsAt ? (
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                {t("overview.trialEndsLabel")}
              </dt>
              <dd className="mt-1.5 text-sm font-medium text-foreground tabular-nums">
                {formatDateOnly(subscription.trialEndsAt, locale)}
              </dd>
            </div>
          ) : null}

          {subscription?.gracePeriodEndsAt ? (
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                {t("overview.graceEndsLabel")}
              </dt>
              <dd className="mt-1.5 text-sm font-medium text-foreground tabular-nums">
                {formatDateOnly(subscription.gracePeriodEndsAt, locale)}
              </dd>
            </div>
          ) : null}

          {subscription?.canceledAt ? (
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                {t("overview.canceledAtLabel")}
              </dt>
              <dd className="mt-1.5 text-sm font-medium text-foreground tabular-nums">
                {formatDateOnly(subscription.canceledAt, locale)}
              </dd>
            </div>
          ) : null}
        </dl>
      </CardContent>
    </Card>
  );
}
