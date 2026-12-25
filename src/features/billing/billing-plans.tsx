"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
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
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { getPlans } from "@/lib/api/billing";
import { queryKeys } from "@/lib/queries/keys";
import { cn } from "@/lib/utils/cn";
import { formatCents, formatNumber } from "@/lib/utils/format";
import {
  PLAN_FEATURE_LABEL_KEYS,
  getPlanCurrencies,
  isFreePlan,
  pickPlanCurrency,
  resolvePlanPrice,
  sortPlans,
} from "@/lib/utils/plans";
import type { BillingCycle, FeatureKey, SubscriptionOverview } from "@/types/api";
import {
  getPlanActionKind,
  hasActivePaidSubscription,
  type PlanSelection,
} from "./billing-config";
import { resolveBillingError } from "./billing-errors";

interface BillingPlansProps {
  overview: SubscriptionOverview;
  canManage: boolean;
  initialCycle: BillingCycle;
  initialCurrency: string | null;
  isBusy: boolean;
  pendingPlanCode: string | null;
  onCheckout: (selection: PlanSelection) => void;
  onChangePlanRequest: (selection: PlanSelection) => void;
}

export function BillingPlans({
  overview,
  canManage,
  initialCycle,
  initialCurrency,
  isBusy,
  pendingPlanCode,
  onCheckout,
  onChangePlanRequest,
}: BillingPlansProps) {
  const t = useTranslations("subscription");
  const tPricing = useTranslations("pricingPage");
  const locale = useLocale();
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(initialCycle);
  const [currency, setCurrency] = useState<string | null>(initialCurrency);

  const plansQuery = useQuery({
    queryKey: queryKeys.plans.all,
    queryFn: getPlans,
    staleTime: 60_000,
  });

  const plans = useMemo(() => sortPlans(plansQuery.data ?? []), [plansQuery.data]);
  const currencies = useMemo(() => getPlanCurrencies(plans), [plans]);
  const selectedCurrency = useMemo(
    () => pickPlanCurrency(currencies, currency),
    [currency, currencies],
  );
  const activePaid = hasActivePaidSubscription(overview);

  const featureLabel = (feature: FeatureKey) =>
    tPricing(PLAN_FEATURE_LABEL_KEYS[feature] as Parameters<typeof tPricing>[0]);

  return (
    <section aria-labelledby="billing-plans-title" className="space-y-4">
      <div className="flex flex-col gap-1">
        <h2
          id="billing-plans-title"
          className="font-display text-lg font-bold tracking-tight text-foreground"
        >
          {t("plans.title")}
        </h2>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {t("plans.description")}
        </p>
      </div>

      {!canManage ? (
        <p className="rounded-lg border border-border bg-surface-secondary px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
          {t("plans.readOnly")}
        </p>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label={t("plans.billingLabel")}
          className="inline-flex w-fit rounded-lg border border-border bg-surface p-1 shadow-xs"
        >
          {(["MONTHLY", "YEARLY"] as const).map((cycle) => {
            const active = billingCycle === cycle;
            return (
              <button
                key={cycle}
                type="button"
                aria-pressed={active}
                onClick={() => setBillingCycle(cycle)}
                disabled={isBusy}
                className={cn(
                  "cursor-pointer rounded-md px-4 py-1.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
                  active
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {cycle === "MONTHLY" ? t("plans.monthly") : t("plans.yearly")}
              </button>
            );
          })}
        </div>

        {currencies.length > 1 ? (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("plans.currencyLabel")}
            </span>
            <Select value={selectedCurrency} onValueChange={setCurrency} disabled={isBusy}>
              <SelectTrigger className="h-9 w-28" aria-label={t("plans.currencyLabel")}>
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
          aria-label={t("plans.loading")}
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          <span className="sr-only">{t("plans.loading")}</span>
          {Array.from({ length: 3 }, (_, index) => (
            <Card key={index} className="flex flex-col gap-4 p-5">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="mt-1 h-9 w-32" />
              <Skeleton className="h-10 w-full rounded-lg" />
              <div className="flex flex-col gap-2 border-t border-border pt-4">
                <Skeleton className="h-3.5 w-2/3" />
                <Skeleton className="h-3.5 w-1/2" />
                <Skeleton className="h-3.5 w-3/5" />
              </div>
            </Card>
          ))}
        </div>
      ) : plansQuery.isError ? (
        <Card>
          <ErrorState
            title={t("plans.errorTitle")}
            description={resolveBillingError(plansQuery.error, t)}
            retryLabel={t("actions.retry")}
            onRetry={() => void plansQuery.refetch()}
          />
        </Card>
      ) : plans.length === 0 ? (
        <Card>
          <EmptyState
            icon={Sparkles}
            title={t("plans.emptyTitle")}
            description={t("plans.emptyDescription")}
          />
        </Card>
      ) : (
        <div className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => {
            const price = resolvePlanPrice(plan, billingCycle, selectedCurrency);
            const isFree = isFreePlan(plan);
            const highlighted = plan.code === "GROWTH" && !plan.contactSales;
            const action = getPlanActionKind({
              plan,
              currentPlanCode: overview.plan.code,
              billingCycle,
              currency: selectedCurrency,
              activePaidSubscription: activePaid,
            });
            const isPendingPlan =
              pendingPlanCode !== null &&
              pendingPlanCode.toUpperCase() === plan.code.toUpperCase();
            const selection: PlanSelection = {
              planCode: plan.code,
              planName: plan.name,
              billingCycle,
              currency: (price?.currency ?? selectedCurrency).toUpperCase(),
            };
            const actionable = action === "checkout" || action === "change_plan";

            return (
              <article
                key={plan.id}
                aria-label={plan.name}
                className={cn(
                  "relative flex h-full flex-col rounded-xl border bg-surface p-5 text-surface-foreground shadow-card",
                  action === "current"
                    ? "border-primary ring-1 ring-primary/35"
                    : "border-border",
                )}
              >
                {highlighted && action !== "current" ? (
                  <Badge
                    variant="default"
                    className="absolute -top-2.5 left-4 bg-primary text-primary-foreground shadow-xs"
                  >
                    {t("plans.mostPopular")}
                  </Badge>
                ) : null}

                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-lg font-bold tracking-tight text-foreground">
                    {plan.name}
                  </h3>
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                    {action === "current" ? (
                      <Badge variant="success" size="sm">
                        {t("plans.currentPlan")}
                      </Badge>
                    ) : null}
                    <Badge variant="muted" size="sm" className="uppercase tracking-wide">
                      {plan.code}
                    </Badge>
                  </div>
                </div>
                <p className="mt-1.5 min-h-10 text-sm leading-relaxed text-muted-foreground">
                  {plan.description}
                </p>

                <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  {plan.contactSales ? (
                    <span className="font-display text-2xl font-bold tracking-tight text-foreground">
                      {t("plans.customPricing")}
                    </span>
                  ) : price ? (
                    <>
                      <span className="font-display text-3xl font-bold leading-none tracking-tight text-foreground tabular-nums">
                        {formatCents(price.amountCents, price.currency, locale, {
                          maximumFractionDigits: 2,
                        })}
                      </span>
                      <span className="text-xs font-medium text-muted-foreground">
                        {billingCycle === "MONTHLY"
                          ? t("plans.perMonth")
                          : t("plans.perYear")}
                      </span>
                    </>
                  ) : (
                    <span className="text-sm font-medium text-muted-foreground">
                      {isFree ? t("plans.actions.free") : t("plans.unavailableCycle")}
                    </span>
                  )}
                </div>

                {action !== "current" ? (
                  <div className="mt-4">
                    {action === "contact_sales" ? (
                      <Button asChild variant="outline" className="w-full">
                        <Link href="/contact">
                          {t("plans.actions.contactSales")}
                          <ArrowRight aria-hidden="true" />
                        </Link>
                      </Button>
                    ) : null}

                    {action === "free" ? (
                      <Button variant="outline" className="w-full" disabled>
                        {t("plans.actions.free")}
                      </Button>
                    ) : null}

                    {action === "unavailable" ? (
                      <Button variant="outline" className="w-full" disabled>
                        {t("plans.actions.unavailable")}
                      </Button>
                    ) : null}

                    {actionable && !canManage ? (
                      <Button variant="outline" className="w-full" disabled>
                        {t("plans.actions.managerOnly")}
                      </Button>
                    ) : null}

                    {actionable && canManage ? (
                      <Button
                        variant={highlighted ? "default" : "outline"}
                        className="w-full"
                        onClick={() => {
                          if (action === "checkout") {
                            onCheckout(selection);
                          } else {
                            onChangePlanRequest(selection);
                          }
                        }}
                        disabled={isBusy}
                        aria-busy={isPendingPlan || undefined}
                      >
                        {isPendingPlan ? (
                          <Loader2 className="animate-spin" aria-hidden="true" />
                        ) : null}
                        {action === "checkout"
                          ? t("plans.actions.checkout", { plan: plan.name })
                          : t("plans.actions.change", { plan: plan.name })}
                      </Button>
                    ) : null}
                  </div>
                ) : (
                  <Button variant="outline" className="mt-4 w-full" disabled>
                    {t("plans.actions.current")}
                  </Button>
                )}

                {action === "unavailable" && !plan.contactSales ? (
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {t("plans.unavailableCycleHint")}
                  </p>
                ) : null}

                {action === "free" ? (
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {activePaid ? t("plans.downgradeNote") : t("plans.freePlanNote")}
                  </p>
                ) : null}

                <div className="mt-5 border-t border-border pt-4">
                  <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {t("plans.limitsTitle")}
                  </h4>
                  <ul className="mt-2.5 flex flex-col gap-2 text-sm text-foreground">
                    <li className="flex items-center gap-2">
                      <Users className="size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>
                        {plan.maxEmployees === null
                          ? tPricing("limits.employeesUnlimited")
                          : tPricing("limits.employees", {
                              count: formatNumber(plan.maxEmployees, locale),
                            })}
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <HardDrive className="size-4 shrink-0 text-brand-teal-ink" aria-hidden="true" />
                      <span>
                        {plan.maxStorageMb === null
                          ? tPricing("limits.storageUnlimited")
                          : tPricing("limits.storage", {
                              count: formatNumber(plan.maxStorageMb, locale),
                            })}
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <ShieldCheck className="size-4 shrink-0 text-chart-4" aria-hidden="true" />
                      <span>
                        {plan.maxAdminSeats === null
                          ? tPricing("limits.adminsUnlimited")
                          : tPricing("limits.admins", {
                              count: formatNumber(plan.maxAdminSeats, locale),
                            })}
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="mt-4 border-t border-border pt-4">
                  <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {t("plans.included")}
                  </h4>
                  <ul className="mt-2.5 flex flex-col gap-2 text-sm text-foreground">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <Check
                          className="mt-0.5 size-4 shrink-0 text-brand-teal-ink"
                          aria-hidden="true"
                        />
                        <span className="leading-snug">{featureLabel(feature)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {canManage ? (
        <p className="flex items-start gap-2 rounded-lg border border-border bg-surface-secondary px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
          <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {t("plans.checkoutNote")}
        </p>
      ) : null}
    </section>
  );
}
