"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  cancelSubscription,
  changePlan,
  createCheckoutSession,
  createPortalSession,
  getSubscription,
  resumeSubscription,
} from "@/lib/api/billing";
import { isForbiddenError } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { redirectToExternal } from "@/lib/utils/redirect";
import type { BillingCycle, SubscriptionOverview } from "@/types/api";
import { BillingAccessState } from "./billing-access-state";
import {
  isSafeBillingRedirectUrl,
  type CheckoutFeedback,
  type PlanSelection,
} from "./billing-config";
import { resolveBillingError } from "./billing-errors";
import { BillingFeedbackBanner } from "./billing-feedback-banner";
import { BillingOverviewCard } from "./billing-overview-card";
import { BillingPlans } from "./billing-plans";
import { BillingUsageCard } from "./billing-usage-card";
import { CancelSubscriptionDialog } from "./cancel-subscription-dialog";

interface SubscriptionPageProps {
  initialFeedback?: CheckoutFeedback;
}

export function SubscriptionPage({ initialFeedback = null }: SubscriptionPageProps) {
  const t = useTranslations("subscription");
  const queryClient = useQueryClient();
  const { user, organization, can, isPlatformOwner } = useAuth();

  const canRead = can(PERMISSIONS.SUBSCRIPTION_READ);
  const canManage = can(PERMISSIONS.BILLING_MANAGE);
  const hasOrganization = Boolean(organization) && Boolean(user?.organizationId);
  const canQuery = Boolean(user) && !isPlatformOwner && hasOrganization && canRead;

  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingPlanCode, setPendingPlanCode] = useState<string | null>(null);
  const [changeSelection, setChangeSelection] = useState<PlanSelection | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const refreshedForFeedback = useRef(false);

  const subscriptionQuery = useQuery<SubscriptionOverview>({
    queryKey: queryKeys.subscription,
    queryFn: getSubscription,
    enabled: canQuery,
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const { refetch: refetchSubscription } = subscriptionQuery;

  // A Stripe return only tells us the browser came back. Always re-read the
  // authoritative subscription state from the server, never trust the query.
  useEffect(() => {
    if (initialFeedback === "success" && canQuery && !refreshedForFeedback.current) {
      refreshedForFeedback.current = true;
      void refetchSubscription();
    }
  }, [canQuery, initialFeedback, refetchSubscription]);

  const checkoutMutation = useMutation({
    mutationFn: (selection: PlanSelection) =>
      createCheckoutSession({
        planCode: selection.planCode,
        billingCycle: selection.billingCycle,
        currency: selection.currency,
      }),
    onMutate: (selection) => {
      setPendingPlanCode(selection.planCode);
      setActionError(null);
    },
    onSuccess: (session) => {
      if (!isSafeBillingRedirectUrl(session.url)) {
        const message = t("errors.invalidRedirect");
        setActionError(message);
        setPendingPlanCode(null);
        toast.error(message);
        return;
      }
      redirectToExternal(session.url);
    },
    onError: (error) => {
      setPendingPlanCode(null);
      const message = resolveBillingError(error, t);
      setActionError(message);
      toast.error(message);
    },
  });

  const portalMutation = useMutation({
    mutationFn: createPortalSession,
    onMutate: () => {
      setActionError(null);
    },
    onSuccess: (session) => {
      if (!isSafeBillingRedirectUrl(session.url)) {
        const message = t("errors.invalidRedirect");
        setActionError(message);
        toast.error(message);
        return;
      }
      redirectToExternal(session.url);
    },
    onError: (error) => {
      const message = resolveBillingError(error, t);
      setActionError(message);
      toast.error(message);
    },
  });

  const changePlanMutation = useMutation({
    mutationFn: (selection: PlanSelection) =>
      changePlan({
        planCode: selection.planCode,
        billingCycle: selection.billingCycle,
        currency: selection.currency,
      }),
    onMutate: (selection) => {
      setPendingPlanCode(selection.planCode);
      setActionError(null);
    },
    onSuccess: (overview) => {
      queryClient.setQueryData(queryKeys.subscription, overview);
      void queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard });
    },
    onSettled: () => {
      setPendingPlanCode(null);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (immediate: boolean) => cancelSubscription({ immediate }),
    onSuccess: (overview, immediate) => {
      queryClient.setQueryData(queryKeys.subscription, overview);
      void queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard });
      toast.success(
        immediate ? t("toasts.canceled") : t("toasts.cancelScheduled"),
      );
    },
  });

  const resumeMutation = useMutation({
    mutationFn: resumeSubscription,
    onSuccess: (overview) => {
      queryClient.setQueryData(queryKeys.subscription, overview);
      void queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard });
      toast.success(t("toasts.resumed"));
    },
  });

  async function handleChangePlan() {
    if (!changeSelection) {
      return;
    }
    setActionError(null);
    try {
      await changePlanMutation.mutateAsync(changeSelection);
      setChangeSelection(null);
      toast.success(t("toasts.planChanged"));
    } catch (error) {
      const message = resolveBillingError(error, t);
      setActionError(message);
      toast.error(message);
      throw error;
    }
  }

  async function handleCancel(immediate: boolean) {
    setActionError(null);
    try {
      await cancelMutation.mutateAsync(immediate);
    } catch (error) {
      const message = resolveBillingError(error, t);
      setActionError(message);
      toast.error(message);
      throw error;
    }
  }

  async function handleResume() {
    setActionError(null);
    try {
      await resumeMutation.mutateAsync();
    } catch (error) {
      const message = resolveBillingError(error, t);
      setActionError(message);
      toast.error(message);
    }
  }

  function handlePortal() {
    portalMutation.mutate();
  }

  if (!user) {
    return null;
  }

  if (isPlatformOwner) {
    return <BillingAccessState reason="platform" />;
  }

  if (!hasOrganization) {
    return <BillingAccessState reason="noOrganization" />;
  }

  if (!canRead || isForbiddenError(subscriptionQuery.error)) {
    return <BillingAccessState reason="forbidden" />;
  }

  const overview = subscriptionQuery.data ?? null;
  const anyPending =
    portalMutation.isPending ||
    changePlanMutation.isPending ||
    cancelMutation.isPending ||
    resumeMutation.isPending ||
    checkoutMutation.isPending;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
      />

      <BillingFeedbackBanner
        feedback={initialFeedback}
        overview={overview}
        isRefreshing={subscriptionQuery.isFetching}
        onRefresh={() => void refetchSubscription()}
      />

      {actionError ? (
        <Alert tone="danger">
          <AlertCircle aria-hidden="true" />
          <div className="min-w-0 space-y-1">
            <AlertTitle>{t("errors.actionTitle")}</AlertTitle>
            <AlertDescription>{actionError}</AlertDescription>
          </div>
        </Alert>
      ) : null}

      {subscriptionQuery.isLoading ? (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col gap-6"
        >
          <span className="sr-only">{t("loading")}</span>
          <Card>
            <CardContent className="space-y-4 p-4 sm:p-5">
              <Skeleton className="h-5 w-52" />
              <Skeleton className="h-3.5 w-full max-w-lg" />
              <div className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }, (_, index) => (
                  <div key={index} className="space-y-2">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-5 w-32" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="grid gap-4 p-4 sm:p-5 md:grid-cols-3">
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="space-y-3 rounded-lg border border-border p-4">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-2 w-full rounded-full" />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : subscriptionQuery.isError && !overview ? (
        <Card>
          <ErrorState
            title={t("errors.loadTitle")}
            description={resolveBillingError(subscriptionQuery.error, t)}
            retryLabel={t("actions.retry")}
            onRetry={() => void refetchSubscription()}
          />
        </Card>
      ) : overview ? (
        <>
          {subscriptionQuery.isError ? (
            <Alert tone="warning">
              <AlertCircle aria-hidden="true" />
              <AlertDescription>
                {resolveBillingError(subscriptionQuery.error, t)}
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="grid items-start gap-6">
            <BillingOverviewCard
              overview={overview}
              canManage={canManage}
              isPortalPending={portalMutation.isPending}
              isCancelPending={cancelMutation.isPending}
              isResumePending={resumeMutation.isPending}
              onManagePortal={handlePortal}
              onCancelRequest={() => {
                setActionError(null);
                setCancelOpen(true);
              }}
              onResume={() => void handleResume()}
            />
            <BillingUsageCard overview={overview} />
          </div>

          <BillingPlans
            overview={overview}
            canManage={canManage}
            initialCycle={(overview.subscription?.billingCycle ?? "MONTHLY") as BillingCycle}
            initialCurrency={overview.subscription?.currency ?? null}
            isBusy={anyPending}
            pendingPlanCode={pendingPlanCode}
            onCheckout={(selection) => checkoutMutation.mutate(selection)}
            onChangePlanRequest={(selection) => {
              setActionError(null);
              setChangeSelection(selection);
            }}
          />

          {changeSelection ? (
            <ConfirmDialog
              open
              onOpenChange={(next) => {
                if (!next) {
                  setChangeSelection(null);
                }
              }}
              title={t("plans.changeDialog.title", { plan: changeSelection.planName })}
              description={t("plans.changeDialog.description", {
                plan: changeSelection.planName,
                cycle:
                  changeSelection.billingCycle === "MONTHLY"
                    ? t("plans.monthly")
                    : t("plans.yearly"),
                currency: changeSelection.currency,
              })}
              confirmLabel={t("plans.changeDialog.confirm")}
              cancelLabel={t("plans.changeDialog.cancel")}
              workingLabel={t("actions.working")}
              tone="default"
              onConfirm={handleChangePlan}
            />
          ) : null}

          {cancelOpen ? (
            <CancelSubscriptionDialog
              open
              onOpenChange={(next) => {
                if (!next) {
                  setCancelOpen(false);
                }
              }}
              onConfirm={handleCancel}
            />
          ) : null}
        </>
      ) : (
        <Card>
          <ErrorState
            title={t("errors.loadTitle")}
            description={t("errors.generic")}
            retryLabel={t("actions.retry")}
            onRetry={() => void refetchSubscription()}
          />
        </Card>
      )}
    </div>
  );
}
