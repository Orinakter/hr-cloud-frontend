"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check, HardDrive, ShieldCheck, Sparkles, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { getPlans } from "@/lib/api/billing";
import { queryKeys } from "@/lib/queries/keys";
import { cn } from "@/lib/utils/cn";
import { formatCents, formatNumber } from "@/lib/utils/format";
import type { BillingCycle, FeatureKey, PublicPlan, PublicPlanPrice } from "@/types/api";

const FEATURE_LABEL_KEYS: Record<FeatureKey, string> = {
  core_hr: "features.core_hr",
  attendance: "features.attendance",
  leave: "features.leave",
  documents: "features.documents",
  basic_reports: "features.basic_reports",
  payroll: "features.payroll",
  recruitment: "features.recruitment",
  performance: "features.performance",
  workflows: "features.workflows",
  advanced_analytics: "features.advanced_analytics",
  automation: "features.automation",
  audit_logs: "features.audit_logs",
  integrations: "features.integrations",
  api_access: "features.api_access",
  sso: "features.sso",
  priority_support: "features.priority_support",
};

function resolvePrice(
  plan: PublicPlan,
  cycle: BillingCycle,
  currency: string,
): PublicPlanPrice | null {
  return (
    plan.prices.find((price) => price.billingCycle === cycle && price.currency === currency) ??
    plan.prices.find((price) => price.billingCycle === cycle) ??
    null
  );
}

export function PricingPlans() {
  const t = useTranslations("pricingPage");
  const locale = useLocale();
  const [billing, setBilling] = useState<BillingCycle>("MONTHLY");
  const [currency, setCurrency] = useState<string | null>(null);

  const plansQuery = useQuery({
    queryKey: queryKeys.plans.all,
    queryFn: getPlans,
    staleTime: 60_000,
  });

  const plans = useMemo(
    () => [...(plansQuery.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
    [plansQuery.data],
  );

  const currencies = useMemo(() => {
    const unique = new Set<string>();
    for (const plan of plans) {
      for (const price of plan.prices) {
        unique.add(price.currency.toUpperCase());
      }
    }
    return [...unique].sort();
  }, [plans]);

  const selectedCurrency = useMemo(() => {
    if (currency && currencies.includes(currency)) {
      return currency;
    }
    return currencies.includes("USD") ? "USD" : (currencies[0] ?? "USD");
  }, [currency, currencies]);

  const featureLabel = (feature: FeatureKey) =>
    t(FEATURE_LABEL_KEYS[feature] as Parameters<typeof t>[0]);

  return (
    <section className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
      <div className="mb-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
        <div
          role="group"
          aria-label={t("billing.label")}
          className="inline-flex rounded-lg border border-border bg-surface p-1 shadow-xs"
        >
          {(["MONTHLY", "YEARLY"] as const).map((cycle) => {
            const active = billing === cycle;
            return (
              <button
                key={cycle}
                type="button"
                aria-pressed={active}
                onClick={() => setBilling(cycle)}
                className={cn(
                  "cursor-pointer rounded-md px-4 py-1.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t(cycle === "MONTHLY" ? "billing.monthly" : "billing.yearly")}
              </button>
            );
          })}
        </div>

        {currencies.length > 1 ? (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("currencyLabel")}
            </span>
            <Select value={selectedCurrency} onValueChange={setCurrency}>
              <SelectTrigger className="h-9 w-28" aria-label={t("currencyLabel")}>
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
          aria-label={t("loading")}
          className="grid gap-5 md:grid-cols-2 lg:grid-cols-3"
        >
          <span className="sr-only">{t("loading")}</span>
          {Array.from({ length: 3 }, (_, index) => (
            <Card key={index} className="flex flex-col gap-4 p-6">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="mt-2 h-10 w-36" />
              <Skeleton className="h-10 w-full rounded-lg" />
              <div className="flex flex-col gap-2.5 border-t border-border pt-5">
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
            title={t("errorTitle")}
            description={t("errorDescription")}
            retryLabel={t("retryLabel")}
            onRetry={() => void plansQuery.refetch()}
          />
        </Card>
      ) : plans.length === 0 ? (
        <Card>
          <EmptyState
            icon={Sparkles}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
          />
        </Card>
      ) : (
        <div className="grid items-stretch gap-5 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => {
            const highlighted = plan.code === "GROWTH" && !plan.contactSales;
            const price = resolvePrice(plan, billing, selectedCurrency);
            const isFree = plan.code === "FREE";
            const custom = plan.contactSales || !price;
            const href = isFree
              ? "/register"
              : custom
                ? "/contact"
                : `/register?plan=${encodeURIComponent(plan.code)}`;

            return (
              <article
                key={plan.id}
                aria-label={plan.name}
                className={cn(
                  "relative flex h-full flex-col rounded-xl border bg-surface p-6 text-surface-foreground shadow-card",
                  highlighted
                    ? "border-primary ring-1 ring-primary/35 lg:-translate-y-1"
                    : "border-border",
                )}
              >
                {highlighted ? (
                  <Badge
                    variant="default"
                    className="absolute -top-3 left-6 bg-primary text-primary-foreground shadow-xs"
                  >
                    {t("mostPopular")}
                  </Badge>
                ) : null}

                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
                    {plan.name}
                  </h2>
                  <Badge variant="muted" size="sm" className="uppercase tracking-wide">
                    {plan.code}
                  </Badge>
                </div>
                <p className="mt-2 min-h-10 text-sm leading-relaxed text-muted-foreground">
                  {plan.description}
                </p>

                <div className="mt-5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  {custom ? (
                    <span className="font-display text-3xl font-bold tracking-tight text-foreground">
                      {t("customPricing")}
                    </span>
                  ) : (
                    <>
                      <span className="font-display text-[2.5rem] font-bold leading-none tracking-tight text-foreground tabular-nums">
                        {formatCents(price.amountCents, price.currency, locale, {
                          maximumFractionDigits: 2,
                        })}
                      </span>
                      <span className="text-sm font-medium text-muted-foreground">
                        {billing === "MONTHLY" ? t("perMonth") : t("perYear")}
                      </span>
                    </>
                  )}
                </div>

                <Button
                  asChild
                  variant={highlighted ? "default" : "outline"}
                  className="mt-5 w-full"
                >
                  <Link href={href}>
                    {isFree
                      ? t("startFree")
                      : custom
                        ? t("contactSales")
                        : t("getStarted")}
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>

                <div className="mt-6 border-t border-border pt-5">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {t("limitsTitle")}
                  </h3>
                  <ul className="mt-3 flex flex-col gap-2 text-sm text-foreground">
                    <li className="flex items-center gap-2">
                      <Users className="size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>
                        {plan.maxEmployees === null
                          ? t("limits.employeesUnlimited")
                          : t("limits.employees", {
                              count: formatNumber(plan.maxEmployees, locale),
                            })}
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <HardDrive className="size-4 shrink-0 text-brand-teal" aria-hidden="true" />
                      <span>
                        {plan.maxStorageMb === null
                          ? t("limits.storageUnlimited")
                          : t("limits.storage", {
                              count: formatNumber(plan.maxStorageMb, locale),
                            })}
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <ShieldCheck className="size-4 shrink-0 text-chart-4" aria-hidden="true" />
                      <span>
                        {plan.maxAdminSeats === null
                          ? t("limits.adminsUnlimited")
                          : t("limits.admins", {
                              count: formatNumber(plan.maxAdminSeats, locale),
                            })}
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="mt-5 border-t border-border pt-5">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {t("included")}
                  </h3>
                  <ul className="mt-3 flex flex-col gap-2 text-sm text-foreground">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <Check
                          className="mt-0.5 size-4 shrink-0 text-brand-teal"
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

      <p className="mx-auto mt-10 max-w-3xl text-center text-xs leading-relaxed text-muted-foreground">
        {t("note")}
      </p>
    </section>
  );
}
