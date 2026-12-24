"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  deletePlatformPlan,
  deletePlatformPrice,
  getPlatformPlans,
} from "@/lib/api/billing";
import { queryKeys } from "@/lib/queries/keys";
import { formatCents, formatNumber } from "@/lib/utils/format";
import { PLAN_FEATURE_LABEL_KEYS } from "@/lib/utils/plans";
import type { FeatureKey, PlatformPlan, PlatformPlanPrice } from "@/types/api";
import {
  sortPlatformPlans,
  sortPlatformPrices,
} from "./platform-config";
import { resolvePlatformError } from "./platform-errors";
import { PlanFormSheet } from "./plan-form-sheet";
import { PriceFormSheet } from "./price-form-sheet";

interface PriceFormState {
  plan: PlatformPlan;
  price: PlatformPlanPrice | null;
}

interface PriceDeleteTarget {
  plan: PlatformPlan;
  price: PlatformPlanPrice;
}

export function PlatformPlans() {
  const t = useTranslations("platform");
  const tCommon = useTranslations("common");
  const tPricing = useTranslations("pricingPage");
  const locale = useLocale();
  const queryClient = useQueryClient();

  const [actionError, setActionError] = useState<string | null>(null);
  const [planFormOpen, setPlanFormOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlatformPlan | null>(null);
  const [priceFormState, setPriceFormState] = useState<PriceFormState | null>(null);
  const [deletePlanTarget, setDeletePlanTarget] = useState<PlatformPlan | null>(null);
  const [deletePriceTarget, setDeletePriceTarget] = useState<PriceDeleteTarget | null>(null);

  const plansQuery = useQuery({
    queryKey: queryKeys.platform.plans,
    queryFn: getPlatformPlans,
    retry: false,
    staleTime: 30_000,
  });

  const plans = useMemo(
    () => sortPlatformPlans(plansQuery.data ?? []),
    [plansQuery.data],
  );

  const deletePlanMutation = useMutation({
    mutationFn: (plan: PlatformPlan) => deletePlatformPlan(plan.id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.platform.plans }),
        queryClient.invalidateQueries({ queryKey: queryKeys.platform.subscriptionsAll }),
        queryClient.invalidateQueries({ queryKey: queryKeys.plans.all }),
      ]);
      toast.success(t("plans.deletedPlan"));
    },
  });

  const deletePriceMutation = useMutation({
    mutationFn: (price: PlatformPlanPrice) => deletePlatformPrice(price.id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.platform.plans }),
        queryClient.invalidateQueries({ queryKey: queryKeys.plans.all }),
      ]);
      toast.success(t("plans.deletedPrice"));
    },
  });

  const featureLabel = (feature: FeatureKey) =>
    tPricing(PLAN_FEATURE_LABEL_KEYS[feature] as Parameters<typeof tPricing>[0]);

  function openCreatePlan() {
    setEditingPlan(null);
    setActionError(null);
    setPlanFormOpen(true);
  }

  function openEditPlan(plan: PlatformPlan) {
    setEditingPlan(plan);
    setActionError(null);
    setPlanFormOpen(true);
  }

  function handlePlanFormOpenChange(open: boolean) {
    setPlanFormOpen(open);
    if (!open) {
      setEditingPlan(null);
    }
  }

  function handlePriceFormOpenChange(open: boolean) {
    if (!open) {
      setPriceFormState(null);
    }
  }

  async function handleDeletePlan() {
    if (!deletePlanTarget) {
      return;
    }
    setActionError(null);
    try {
      await deletePlanMutation.mutateAsync(deletePlanTarget);
    } catch (error) {
      const message = resolvePlatformError(error, t);
      setActionError(message);
      toast.error(message);
      throw error;
    }
  }

  async function handleDeletePrice() {
    if (!deletePriceTarget) {
      return;
    }
    setActionError(null);
    try {
      await deletePriceMutation.mutateAsync(deletePriceTarget.price);
    } catch (error) {
      const message = resolvePlatformError(error, t);
      setActionError(message);
      toast.error(message);
      throw error;
    }
  }

  const deletePriceCycle = deletePriceTarget
    ? t(`plans.cycles.${deletePriceTarget.price.billingCycle}`)
    : "";
  const deletePriceAmount = deletePriceTarget
    ? formatCents(
        deletePriceTarget.price.amountCents,
        deletePriceTarget.price.currency,
        locale,
      )
    : "";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("plans.eyebrow")}
        title={t("plans.title")}
        description={t("plans.description")}
        actions={
          <Button onClick={openCreatePlan}>
            <Plus aria-hidden="true" />
            {t("plans.create")}
          </Button>
        }
      />

      {actionError ? (
        <Alert tone="danger">
          <AlertTitle>{t("errors.actionTitle")}</AlertTitle>
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      ) : null}

      {plansQuery.isLoading ? (
        <div className="space-y-4" aria-busy="true">
          {Array.from({ length: 2 }, (_, index) => (
            <Card key={`plan-skeleton-${index}`}>
              <CardContent className="space-y-4 p-5">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-6 w-40" />
                  <Skeleton className="h-5 w-16" />
                  <Skeleton className="h-5 w-16" />
                </div>
                <Skeleton className="h-4 w-2/3" />
                <div className="grid gap-2 sm:grid-cols-3">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : plansQuery.isError ? (
        <Card>
          <ErrorState
            title={t("plans.errorTitle")}
            description={resolvePlatformError(plansQuery.error, t)}
            onRetry={() => void plansQuery.refetch()}
            retryLabel={tCommon("retry")}
          />
        </Card>
      ) : plans.length === 0 ? (
        <Card>
          <EmptyState
            icon={Plus}
            title={t("plans.emptyTitle")}
            description={t("plans.emptyDescription")}
            action={
              <Button onClick={openCreatePlan}>
                <Plus aria-hidden="true" />
                {t("plans.create")}
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {plans.map((plan) => {
            const prices = sortPlatformPrices(plan.prices);
            return (
              <Card key={plan.id}>
                <CardContent className="space-y-5 p-4 sm:p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
                          {plan.name}
                        </h2>
                        <Badge variant="outline">{plan.code}</Badge>
                        <Badge variant={plan.isActive ? "success" : "muted"}>
                          {plan.isActive ? t("plans.active") : t("plans.inactive")}
                        </Badge>
                        <Badge variant={plan.isPublic ? "info" : "muted"}>
                          {plan.isPublic ? t("plans.public") : t("plans.private")}
                        </Badge>
                        <Badge variant="muted">
                          {plan.contactSales
                            ? t("plans.contactSales")
                            : t("plans.selfService")}
                        </Badge>
                      </div>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {plan.description.trim().length > 0
                          ? plan.description
                          : t("plans.noDescription")}
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                        <span>
                          {t("plans.sortOrder", {
                            order: formatNumber(plan.sortOrder, locale),
                          })}
                        </span>
                        <span>
                          {t("plans.subscriptionCount", {
                            count: formatNumber(plan.subscriptionCount, locale),
                          })}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 self-start">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditPlan(plan)}
                        aria-label={t("plans.rowActions.editPlan", { name: plan.name })}
                      >
                        <Pencil aria-hidden="true" />
                        {tCommon("edit")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-danger-strong hover:bg-danger-subtle"
                        onClick={() => {
                          setActionError(null);
                          setDeletePlanTarget(plan);
                        }}
                        aria-label={t("plans.rowActions.deletePlan", { name: plan.name })}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-3">
                    <div className="rounded-lg border border-border bg-surface-secondary/50 px-3 py-2 text-sm text-foreground">
                      {plan.maxEmployees === null
                        ? t("plans.limits.employeesUnlimited")
                        : t("plans.limits.employees", {
                            count: formatNumber(plan.maxEmployees, locale),
                          })}
                    </div>
                    <div className="rounded-lg border border-border bg-surface-secondary/50 px-3 py-2 text-sm text-foreground">
                      {plan.maxStorageMb === null
                        ? t("plans.limits.storageUnlimited")
                        : t("plans.limits.storage", {
                            count: formatNumber(plan.maxStorageMb, locale),
                          })}
                    </div>
                    <div className="rounded-lg border border-border bg-surface-secondary/50 px-3 py-2 text-sm text-foreground">
                      {plan.maxAdminSeats === null
                        ? t("plans.limits.adminsUnlimited")
                        : t("plans.limits.admins", {
                            count: formatNumber(plan.maxAdminSeats, locale),
                          })}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {t("plans.featuresLabel")}
                    </p>
                    {plan.features.length > 0 ? (
                      <ul className="flex flex-wrap gap-1.5">
                        {plan.features.map((feature) => (
                          <li key={feature}>
                            <Badge variant="secondary" size="sm">
                              {featureLabel(feature)}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {t("plans.noFeatures")}
                      </p>
                    )}
                  </div>

                  <div className="rounded-lg border border-border">
                    <div className="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <h3 className="font-display text-sm font-semibold text-foreground">
                        {t("plans.pricesTitle")}
                      </h3>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setActionError(null);
                          setPriceFormState({ plan, price: null });
                        }}
                        aria-label={t("plans.rowActions.addPrice", { name: plan.name })}
                      >
                        <Plus aria-hidden="true" />
                        {t("plans.addPrice")}
                      </Button>
                    </div>
                    {prices.length === 0 ? (
                      <p className="px-4 py-4 text-sm text-muted-foreground">
                        {t("plans.noPrices")}
                      </p>
                    ) : (
                      <div className="divide-y divide-border">
                        {prices.map((price) => {
                          const cycleLabel = t(`plans.cycles.${price.billingCycle}`);
                          return (
                            <div
                              key={price.id}
                              className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="outline">{cycleLabel}</Badge>
                                <span className="font-display text-base font-semibold tabular-nums text-foreground">
                                  {formatCents(price.amountCents, price.currency, locale)}
                                </span>
                                <Badge variant={price.isActive ? "success" : "muted"}>
                                  {price.isActive
                                    ? t("plans.priceActive")
                                    : t("plans.priceInactive")}
                                </Badge>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                                <span>
                                  {t("plans.stripePriceIdLabel")}:{" "}
                                  <span className="font-mono text-foreground">
                                    {price.stripePriceId ?? t("plans.stripePriceUnlinked")}
                                  </span>
                                </span>
                                <div className="flex items-center gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => {
                                      setActionError(null);
                                      setPriceFormState({ plan, price });
                                    }}
                                    aria-label={t("plans.rowActions.editPrice", {
                                      cycle: cycleLabel,
                                      currency: price.currency,
                                      name: plan.name,
                                    })}
                                  >
                                    <Pencil aria-hidden="true" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    className="text-danger-strong hover:bg-danger-subtle"
                                    onClick={() => {
                                      setActionError(null);
                                      setDeletePriceTarget({ plan, price });
                                    }}
                                    aria-label={t("plans.rowActions.deletePrice", {
                                      cycle: cycleLabel,
                                      currency: price.currency,
                                      name: plan.name,
                                    })}
                                  >
                                    <Trash2 aria-hidden="true" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <PlanFormSheet
        open={planFormOpen}
        onOpenChange={handlePlanFormOpenChange}
        plan={editingPlan}
        onSaved={() => setActionError(null)}
      />

      <PriceFormSheet
        open={priceFormState !== null}
        onOpenChange={handlePriceFormOpenChange}
        plan={priceFormState?.plan ?? null}
        price={priceFormState?.price ?? null}
        onSaved={() => setActionError(null)}
      />

      <ConfirmDialog
        open={deletePlanTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeletePlanTarget(null);
          }
        }}
        title={t("plans.deletePlanTitle", {
          name: deletePlanTarget?.name ?? "",
        })}
        description={t("plans.deletePlanDescription")}
        confirmLabel={t("plans.deleteConfirm")}
        cancelLabel={tCommon("cancel")}
        workingLabel={t("plans.deleteWorking")}
        onConfirm={handleDeletePlan}
      />

      <ConfirmDialog
        open={deletePriceTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeletePriceTarget(null);
          }
        }}
        title={t("plans.deletePriceTitle", {
          cycle: deletePriceCycle,
          currency: deletePriceTarget?.price.currency ?? "",
        })}
        description={t("plans.deletePriceDescription", {
          amount: deletePriceAmount,
          plan: deletePriceTarget?.plan.name ?? "",
        })}
        confirmLabel={t("plans.deleteConfirm")}
        cancelLabel={tCommon("cancel")}
        workingLabel={t("plans.deleteWorking")}
        onConfirm={handleDeletePrice}
      />
    </div>
  );
}
