"use client";

import { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  HardDrive,
  Loader2,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { createCheckoutSession, getPlans } from "@/lib/api/billing";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { cn } from "@/lib/utils/cn";
import { formatCents, formatNumber } from "@/lib/utils/format";
import {
  PLAN_FEATURE_LABEL_KEYS,
  getPlanCurrencies,
  pickPlanCurrency,
  resolvePlanPrice,
  sortPlans,
} from "@/lib/utils/plans";
import { isSafeExternalRedirectUrl, redirectToExternal } from "@/lib/utils/redirect";
import { resolveOnboardingError } from "./onboarding-errors";
import type { BillingCycle, CheckoutSessionInput, FeatureKey, PublicPlan } from "@/types/api";

interface PlanStepProps {
  /** Validated plan code captured from `/register?plan=CODE` or other entry points. */
  initialPlanCode?: string | null;
  canCheckout: boolean;
  onBack: () => void;
  /** Called when the workspace stays on Free/the current plan or defers the decision. */
  onComplete: () => void;
}

export function PlanStep({ initialPlanCode, canCheckout, onBack, onComplete }: PlanStepProps) {
  const t = useTranslations("onboarding");
  const tPricing = useTranslations("pricingPage");
  const locale = useLocale();
  const { overview, isLoading: subscriptionLoading } = useSubscription();
  const [billing, setBilling] = useState<BillingCycle>("MONTHLY");
  const [currency, setCurrency] = useState<string | null>(null);
  const [chosenCode, setChosenCode] = useState<string | null>(
    initialPlanCode ? initialPlanCode.toUpperCase() : null,
  );
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const plansQuery = useQuery({
    queryKey: queryKeys.plans.all,
    queryFn: getPlans,
    staleTime: 60_000,
  });

  const plans = useMemo(
    () => sortPlans(plansQuery.data ?? []),
    [plansQuery.data],
  );

  const currencies = useMemo(() => getPlanCurrencies(plans), [plans]);
  const selectedCurrency = useMemo(() => pickPlanCurrency(currencies, currency), [currency, currencies]);

  const currentPlanCode = overview?.plan.code ?? null;

  const featureLabel = (feature: FeatureKey) =>
    tPricing(PLAN_FEATURE_LABEL_KEYS[feature] as Parameters<typeof tPricing>[0]);

  const isSelectable = useCallback(
    (plan: PublicPlan): boolean => {
      if (plan.code === currentPlanCode) {
        return true;
      }
      if (plan.contactSales) {
        return false;
      }
      if (plan.code === "FREE") {
        return !currentPlanCode;
      }
      return resolvePlanPrice(plan, billing, selectedCurrency) !== null;
    },
    [billing, currentPlanCode, selectedCurrency],
  );

  const selectedPlan = useMemo(() => {
    const candidates = [chosenCode, currentPlanCode].filter((code): code is string => Boolean(code));
    for (const code of candidates) {
      const plan = plans.find((candidate) => candidate.code === code);
      if (plan && isSelectable(plan)) {
        return plan;
      }
    }
    return null;
  }, [chosenCode, currentPlanCode, isSelectable, plans]);

  const selectedPrice = selectedPlan
    ? resolvePlanPrice(selectedPlan, billing, selectedCurrency)
    : null;

  const mutation = useMutation({
    mutationFn: (input: CheckoutSessionInput) => createCheckoutSession(input),
    onSuccess: (session) => {
      if (!isSafeExternalRedirectUrl(session.url)) {
        setCheckoutError(t("plan.invalidRedirect"));
        return;
      }
      redirectToExternal(session.url);
    },
    onError: (error) => {
      setCheckoutError(resolveOnboardingError(error, t));
    },
  });

  const isPending = mutation.isPending;

  function handleContinue() {
    if (!selectedPlan || isPending) {
      return;
    }
    setCheckoutError(null);
    if (selectedPlan.code === "FREE" || selectedPlan.code === currentPlanCode) {
      onComplete();
      return;
    }
    if (!canCheckout) {
      return;
    }
    mutation.mutate({
      planCode: selectedPlan.code,
      billingCycle: billing,
      currency: (selectedPrice?.currency ?? selectedCurrency).toUpperCase(),
    });
  }

  const continueLabel = !selectedPlan
    ? t("actions.continue")
    : selectedPlan.code === "FREE"
      ? t("actions.continueWithFree")
      : selectedPlan.code === currentPlanCode
        ? t("actions.continueWithCurrent")
        : isPending
          ? t("actions.startingCheckout")
          : t("actions.startCheckout");

  const primaryDisabled =
    !selectedPlan ||
    isPending ||
    plansQuery.isLoading ||
    plansQuery.isError ||
    (!canCheckout && selectedPlan.code !== "FREE" && selectedPlan.code !== currentPlanCode);

  return (
    <Card>
      <div className="flex flex-col gap-1.5 p-5 pb-0 sm:p-6 sm:pb-0">
        <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
          {t("plan.title")}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("plan.description")}</p>
      </div>

      <div className="p-5 sm:p-6">
        {!canCheckout ? (
          <Alert tone="neutral" className="mb-5">
            <AlertDescription>{t("readOnly.billing")}</AlertDescription>
          </Alert>
        ) : null}

        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="group"
            aria-label={t("plan.billingLabel")}
            className="inline-flex w-fit rounded-lg border border-border bg-surface p-1 shadow-xs"
          >
            {(["MONTHLY", "YEARLY"] as const).map((cycle) => {
              const active = billing === cycle;
              return (
                <button
                  key={cycle}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setBilling(cycle);
                    setCheckoutError(null);
                  }}
                  disabled={isPending}
                  className={cn(
                    "cursor-pointer rounded-md px-4 py-1.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
                    active
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {cycle === "MONTHLY" ? t("plan.monthly") : t("plan.yearly")}
                </button>
              );
            })}
          </div>

          {currencies.length > 1 ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("plan.currencyLabel")}
              </span>
              <Select
                value={selectedCurrency}
                onValueChange={(value) => {
                  setCurrency(value);
                  setCheckoutError(null);
                }}
                disabled={isPending}
              >
                <SelectTrigger className="h-9 w-28" aria-label={t("plan.currencyLabel")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {currencies.map((code) => (
                    <SelectItem key={code} value={code}>
                      {code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
        </div>

        {plansQuery.isLoading ? (
          <div
            role="status"
            aria-live="polite"
            aria-label={t("plan.loading")}
            className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            <span className="sr-only">{t("plan.loading")}</span>
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="rounded-xl border border-border bg-surface p-5">
                <div className="flex items-center justify-between gap-3">
                  <Skeleton className="h-5 w-28" />
                  <Skeleton className="size-4 rounded-full" />
                </div>
                <Skeleton className="mt-3 h-3.5 w-full" />
                <Skeleton className="mt-2 h-3.5 w-2/3" />
                <Skeleton className="mt-5 h-9 w-32" />
                <div className="mt-5 flex flex-col gap-2 border-t border-border pt-4">
                  <Skeleton className="h-3.5 w-2/3" />
                  <Skeleton className="h-3.5 w-1/2" />
                  <Skeleton className="h-3.5 w-3/5" />
                </div>
              </div>
            ))}
          </div>
        ) : plansQuery.isError ? (
          <div className="rounded-xl border border-border">
            <ErrorState
              title={t("plan.errorTitle")}
              description={t("plan.errorDescription")}
              retryLabel={t("actions.retry")}
              onRetry={() => void plansQuery.refetch()}
            />
          </div>
        ) : plans.length === 0 ? (
          <div className="rounded-xl border border-border">
            <EmptyState
              icon={Sparkles}
              title={t("plan.emptyTitle")}
              description={t("plan.emptyDescription")}
            />
          </div>
        ) : (
          <div role="radiogroup" aria-label={t("plan.title")} className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
            {plans.map((plan) => {
              const isFree = plan.code === "FREE";
              const isCurrent = plan.code === currentPlanCode;
              const price = resolvePlanPrice(plan, billing, selectedCurrency);
              const unavailable = !isCurrent && !plan.contactSales && !isFree && !price;
              const selectable = isSelectable(plan);
              const selected = selectedPlan?.code === plan.code;
              const highlighted = plan.code === "GROWTH" && !plan.contactSales;
              const downgradeBlocked = isFree && !selectable;

              return (
                <article
                  key={plan.id}
                  className={cn(
                    "relative flex h-full flex-col rounded-xl border bg-surface p-5 text-surface-foreground shadow-card transition-[border-color,box-shadow] duration-150",
                    selected
                      ? "border-primary ring-1 ring-primary/35"
                      : "border-border",
                  )}
                >
                  {highlighted ? (
                    <Badge variant="default" className="absolute -top-2.5 left-4 bg-primary text-primary-foreground shadow-xs">
                      {t("plan.mostPopular")}
                    </Badge>
                  ) : null}

                  <label
                    className={cn(
                      "flex flex-1 flex-col",
                      selectable ? "cursor-pointer" : "cursor-default",
                    )}
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="font-display text-lg font-bold tracking-tight text-foreground">
                        {plan.name}
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        {isCurrent ? (
                          <Badge variant="success" size="sm">
                            {t("plan.currentPlan")}
                          </Badge>
                        ) : null}
                        <input
                          type="radio"
                          name="onboarding-plan"
                          value={plan.code}
                          className="mt-1 size-4 cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50"
                          checked={selected}
                          disabled={!selectable || isPending}
                          aria-label={t("plan.selectPlan", { plan: plan.name })}
                          onChange={() => {
                            setChosenCode(plan.code);
                            setCheckoutError(null);
                          }}
                        />
                      </span>
                    </span>

                    <span className="mt-1.5 block min-h-10 text-sm leading-relaxed text-muted-foreground">
                      {plan.description}
                    </span>

                    <span className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      {plan.contactSales ? (
                        <span className="font-display text-2xl font-bold tracking-tight text-foreground">
                          {t("plan.customPricing")}
                        </span>
                      ) : price ? (
                        <>
                          <span className="font-display text-3xl font-bold leading-none tracking-tight text-foreground tabular-nums">
                            {formatCents(price.amountCents, price.currency, locale, {
                              maximumFractionDigits: 2,
                            })}
                          </span>
                          <span className="text-xs font-medium text-muted-foreground">
                            {billing === "MONTHLY" ? tPricing("perMonth") : tPricing("perYear")}
                          </span>
                        </>
                      ) : isFree ? (
                        <span className="font-display text-2xl font-bold tracking-tight text-foreground">
                          {t("plan.freePrice")}
                        </span>
                      ) : (
                        <span className="text-sm font-medium text-muted-foreground">
                          {t("plan.unavailableCycle")}
                        </span>
                      )}
                    </span>

                    <span className="mt-4 block border-t border-border pt-4">
                      <span className="block text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                        {tPricing("limitsTitle")}
                      </span>
                      <span className="mt-2.5 flex flex-col gap-1.5 text-sm text-foreground">
                        <span className="flex items-center gap-2">
                          <Users className="size-4 shrink-0 text-primary" aria-hidden="true" />
                          <span>
                            {plan.maxEmployees === null
                              ? tPricing("limits.employeesUnlimited")
                              : tPricing("limits.employees", {
                                  count: formatNumber(plan.maxEmployees, locale),
                                })}
                          </span>
                        </span>
                        <span className="flex items-center gap-2">
                          <HardDrive className="size-4 shrink-0 text-brand-teal-ink" aria-hidden="true" />
                          <span>
                            {plan.maxStorageMb === null
                              ? tPricing("limits.storageUnlimited")
                              : tPricing("limits.storage", {
                                  count: formatNumber(plan.maxStorageMb, locale),
                                })}
                          </span>
                        </span>
                        <span className="flex items-center gap-2">
                          <ShieldCheck className="size-4 shrink-0 text-chart-4" aria-hidden="true" />
                          <span>
                            {plan.maxAdminSeats === null
                              ? tPricing("limits.adminsUnlimited")
                              : tPricing("limits.admins", {
                                  count: formatNumber(plan.maxAdminSeats, locale),
                                })}
                          </span>
                        </span>
                      </span>
                    </span>

                    <span className="mt-4 block border-t border-border pt-4">
                      <span className="block text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                        {tPricing("included")}
                      </span>
                      <span className="mt-2.5 flex flex-col gap-1.5 text-sm text-foreground">
                        {plan.features.map((feature) => (
                          <span key={feature} className="flex items-start gap-2">
                            <Check className="mt-0.5 size-4 shrink-0 text-brand-teal-ink" aria-hidden="true" />
                            <span className="leading-snug">{featureLabel(feature)}</span>
                          </span>
                        ))}
                      </span>
                    </span>

                    {unavailable ? (
                      <span className="mt-3 block text-xs leading-relaxed text-muted-foreground">
                        {t("plan.unavailableCycleHint")}
                      </span>
                    ) : null}
                    {downgradeBlocked ? (
                      <span className="mt-3 block text-xs leading-relaxed text-muted-foreground">
                        {t("plan.downgradeNote")}
                      </span>
                    ) : null}
                  </label>

                  {plan.contactSales ? (
                    <Button asChild variant="outline" size="sm" className="mt-4 w-full">
                      <Link href="/contact">
                        {t("actions.contactSales")}
                        <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}

        {selectedPlan && selectedPlan.code !== "FREE" && selectedPlan.code !== currentPlanCode ? (
          <p className="mt-4 flex items-start gap-2 rounded-lg border border-border bg-surface-secondary px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
            <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {t("plan.checkoutNote")}
          </p>
        ) : null}

        {checkoutError ? (
          <Alert tone="danger" className="mt-4">
            <AlertTitle>{t("plan.selectErrorTitle")}</AlertTitle>
            <AlertDescription>{checkoutError}</AlertDescription>
          </Alert>
        ) : null}

        {!selectedPlan && plans.length > 0 && !plansQuery.isLoading && !subscriptionLoading ? (
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground" role="status">
            {t("plan.selectHint")}
          </p>
        ) : null}

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
          <Button type="button" variant="ghost" onClick={onBack} disabled={isPending}>
            <ArrowLeft aria-hidden="true" />
            {t("actions.back")}
          </Button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            <Button type="button" variant="outline" onClick={onComplete} disabled={isPending}>
              {t("actions.decideLater")}
            </Button>
            <Button
              type="button"
              onClick={handleContinue}
              disabled={primaryDisabled}
              aria-busy={isPending || undefined}
            >
              {isPending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : null}
              {continueLabel}
              {!isPending ? <ArrowRight aria-hidden="true" /> : null}
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
