"use client";

import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { getStatusBadgeVariant } from "@/features/billing/billing-config";
import { Link } from "@/i18n/navigation";
import {
  assignOrganizationSubscription,
  getPlatformPlans,
} from "@/lib/api/billing";
import { queryKeys } from "@/lib/queries/keys";
import { formatDateOnly } from "@/lib/utils/format";
import type { PlatformPlan, SubscriptionOverview } from "@/types/api";
import {
  PLATFORM_ASSIGN_BILLING_CYCLE_VALUES,
  PLATFORM_SUBSCRIPTION_STATUS_VALUES,
  buildAssignSubscriptionInput,
  resolveAssignInitialValues,
  sortPlatformPlans,
  type PlatformAssignFormValues,
} from "./platform-config";
import { resolvePlatformError } from "./platform-errors";
import {
  createPlatformAssignSchema,
  type PlatformAssignSchemaValues,
} from "./platform-schemas";

interface PlatformAssignSubscriptionProps {
  organizationId: string;
  prefill?: Partial<PlatformAssignFormValues>;
}

interface AssignFormProps {
  organizationId: string;
  plans: PlatformPlan[];
  initialValues: PlatformAssignFormValues;
  onAssigned: (overview: SubscriptionOverview) => void;
}

function AssignForm({
  organizationId,
  plans,
  initialValues,
  onAssigned,
}: AssignFormProps) {
  const t = useTranslations("platform");
  const queryClient = useQueryClient();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const schema = useMemo(() => createPlatformAssignSchema(t), [t]);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<PlatformAssignSchemaValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: initialValues,
  });

  const selectedStatus = useWatch({ control, name: "status" });

  const mutation = useMutation({
    mutationFn: (values: PlatformAssignSchemaValues) =>
      assignOrganizationSubscription(
        organizationId,
        buildAssignSubscriptionInput(values),
      ),
    onSuccess: async (overview) => {
      setSubmitError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.platform.subscriptionsAll }),
        queryClient.invalidateQueries({ queryKey: queryKeys.platform.plans }),
        queryClient.invalidateQueries({ queryKey: queryKeys.plans.all }),
      ]);
      toast.success(t("assign.assigned"));
      onAssigned(overview);
    },
    onError: (error) => {
      setSubmitError(resolvePlatformError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const planError = errors.planCode?.message;
  const statusError = errors.status?.message;
  const cycleError = errors.billingCycle?.message;
  const startError = errors.currentPeriodStart?.message;
  const endError = errors.currentPeriodEnd?.message;
  const trialError = errors.trialEndsAt?.message;
  const graceError = errors.gracePeriodEndsAt?.message;

  return (
    <Card>
      <CardContent className="p-4 sm:p-5">
        <form
          noValidate
          onSubmit={handleSubmit((values) => {
            setSubmitError(null);
            mutation.mutate(values);
          })}
          className="space-y-5"
        >
          {submitError ? (
            <Alert tone="danger">
              <AlertTitle>{t("assign.saveErrorTitle")}</AlertTitle>
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="rounded-lg border border-border bg-surface-secondary/50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("assign.organizationLabel")}
            </p>
            <p className="mt-1 break-all font-mono text-sm text-foreground">
              {organizationId}
            </p>
          </div>

          <FormField
            htmlFor="assign-plan"
            label={t("assign.planLabel")}
            required
            hint={t("assign.planHint")}
            error={planError}
          >
            <Controller
              control={control}
              name="planCode"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isPending}
                >
                  <SelectTrigger
                    id="assign-plan"
                    aria-label={t("assign.planLabel")}
                    aria-invalid={planError ? true : undefined}
                    aria-describedby={fieldDescribedBy(
                      "assign-plan",
                      planError,
                      t("assign.planHint"),
                    )}
                  >
                    <SelectValue placeholder={t("assign.planPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {plans.map((plan) => (
                      <SelectItem key={plan.id} value={plan.code}>
                        {plan.name} ({plan.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              htmlFor="assign-status"
              label={t("assign.statusLabel")}
              required
              error={statusError}
            >
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={isPending}
                  >
                    <SelectTrigger
                      id="assign-status"
                      aria-label={t("assign.statusLabel")}
                      aria-invalid={statusError ? true : undefined}
                      aria-describedby={fieldDescribedBy("assign-status", statusError)}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PLATFORM_SUBSCRIPTION_STATUS_VALUES.map((status) => (
                        <SelectItem key={status} value={status}>
                          {t(`subscriptions.statuses.${status}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>

            <FormField
              htmlFor="assign-cycle"
              label={t("assign.cycleLabel")}
              error={cycleError}
            >
              <Controller
                control={control}
                name="billingCycle"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={isPending}
                  >
                    <SelectTrigger
                      id="assign-cycle"
                      aria-label={t("assign.cycleLabel")}
                      aria-invalid={cycleError ? true : undefined}
                      aria-describedby={fieldDescribedBy("assign-cycle", cycleError)}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PLATFORM_ASSIGN_BILLING_CYCLE_VALUES.map((cycle) => (
                        <SelectItem key={cycle} value={cycle}>
                          {cycle === "NONE"
                            ? t("assign.cycleNone")
                            : t(`subscriptions.cycles.${cycle}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
          </div>

          {selectedStatus === "CANCELED" ? (
            <Alert tone="neutral">
              <AlertDescription>{t("assign.canceledHint")}</AlertDescription>
            </Alert>
          ) : null}

          <section className="space-y-3" aria-labelledby="assign-dates-title">
            <div>
              <h2
                id="assign-dates-title"
                className="font-display text-base font-semibold text-foreground"
              >
                {t("assign.datesTitle")}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {t("assign.datesDescription")}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="assign-period-start"
                label={t("assign.currentPeriodStartLabel")}
                error={startError}
              >
                <Input
                  id="assign-period-start"
                  type="date"
                  disabled={isPending}
                  aria-invalid={startError ? true : undefined}
                  aria-describedby={fieldDescribedBy("assign-period-start", startError)}
                  {...register("currentPeriodStart")}
                />
              </FormField>
              <FormField
                htmlFor="assign-period-end"
                label={t("assign.currentPeriodEndLabel")}
                error={endError}
              >
                <Input
                  id="assign-period-end"
                  type="date"
                  disabled={isPending}
                  aria-invalid={endError ? true : undefined}
                  aria-describedby={fieldDescribedBy("assign-period-end", endError)}
                  {...register("currentPeriodEnd")}
                />
              </FormField>
              <FormField
                htmlFor="assign-trial-ends"
                label={t("assign.trialEndsAtLabel")}
                error={trialError}
              >
                <Input
                  id="assign-trial-ends"
                  type="date"
                  disabled={isPending}
                  aria-invalid={trialError ? true : undefined}
                  aria-describedby={fieldDescribedBy("assign-trial-ends", trialError)}
                  {...register("trialEndsAt")}
                />
              </FormField>
              <FormField
                htmlFor="assign-grace-ends"
                label={t("assign.gracePeriodEndsAtLabel")}
                error={graceError}
              >
                <Input
                  id="assign-grace-ends"
                  type="date"
                  disabled={isPending}
                  aria-invalid={graceError ? true : undefined}
                  aria-describedby={fieldDescribedBy("assign-grace-ends", graceError)}
                  {...register("gracePeriodEndsAt")}
                />
              </FormField>
            </div>
          </section>

          <FormField
            htmlFor="assign-cancel-at-period-end"
            label={t("assign.cancelAtPeriodEndLabel")}
            hint={t("assign.cancelAtPeriodEndHint")}
          >
            <Controller
              control={control}
              name="cancelAtPeriodEnd"
              render={({ field }) => (
                <Switch
                  id="assign-cancel-at-period-end"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={isPending}
                  aria-describedby={fieldDescribedBy(
                    "assign-cancel-at-period-end",
                    undefined,
                    t("assign.cancelAtPeriodEndHint"),
                  )}
                />
              )}
            />
          </FormField>

          <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
            <Button type="submit" disabled={isPending} aria-busy={isPending || undefined}>
              {isPending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Save aria-hidden="true" />
              )}
              {isPending ? t("assign.submitting") : t("assign.submit")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

interface AssignResultCardProps {
  organizationId: string;
  overview: SubscriptionOverview;
  onAssignAnother: () => void;
}

function AssignResultCard({
  organizationId,
  overview,
  onAssignAnother,
}: AssignResultCardProps) {
  const t = useTranslations("platform");
  const locale = useLocale();
  const subscription = overview.subscription;

  const start = subscription?.currentPeriodStart
    ? formatDateOnly(subscription.currentPeriodStart, locale)
    : null;
  const end = subscription?.currentPeriodEnd
    ? formatDateOnly(subscription.currentPeriodEnd, locale)
    : null;
  const period = start && end
    ? t("subscriptions.periodRange", { start, end })
    : start ?? end ?? t("subscriptions.noPeriod");

  const cycleLabel = subscription?.billingCycle
    ? t(`subscriptions.cycles.${subscription.billingCycle}`)
    : t("assign.cycleNone");

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("assign.resultTitle")}</CardTitle>
        <CardDescription>{t("assign.resultDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5 p-4 pt-0 sm:p-5 sm:pt-0">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("assign.result.organization")}
            </dt>
            <dd className="mt-1 break-all font-mono text-sm text-foreground">
              {organizationId}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("assign.result.plan")}
            </dt>
            <dd className="mt-1 text-sm font-medium text-foreground">
              {overview.plan.name} ({overview.plan.code})
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("assign.result.status")}
            </dt>
            <dd className="mt-1">
              {subscription ? (
                <Badge variant={getStatusBadgeVariant(subscription.status)}>
                  {t(`subscriptions.statuses.${subscription.status}`)}
                </Badge>
              ) : (
                <span className="text-sm text-muted-foreground">
                  {t("assign.result.notRecorded")}
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("assign.result.cycle")}
            </dt>
            <dd className="mt-1 text-sm text-foreground">{cycleLabel}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("assign.result.currency")}
            </dt>
            <dd className="mt-1 text-sm text-foreground">
              {subscription?.currency ?? t("assign.result.notRecorded")}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("assign.result.period")}
            </dt>
            <dd className="mt-1 text-sm text-foreground">{period}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("assign.result.trialEnds")}
            </dt>
            <dd className="mt-1 text-sm text-foreground">
              {subscription?.trialEndsAt
                ? formatDateOnly(subscription.trialEndsAt, locale)
                : t("assign.result.notRecorded")}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("assign.result.graceEnds")}
            </dt>
            <dd className="mt-1 text-sm text-foreground">
              {subscription?.gracePeriodEndsAt
                ? formatDateOnly(subscription.gracePeriodEndsAt, locale)
                : t("assign.result.notRecorded")}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("assign.result.cancelAtPeriodEnd")}
            </dt>
            <dd className="mt-1 text-sm text-foreground">
              {subscription
                ? subscription.cancelAtPeriodEnd
                  ? t("assign.result.yes")
                  : t("assign.result.no")
                : t("assign.result.notRecorded")}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("assign.result.canceledAt")}
            </dt>
            <dd className="mt-1 text-sm text-foreground">
              {subscription?.canceledAt
                ? formatDateOnly(subscription.canceledAt, locale)
                : t("assign.result.notRecorded")}
            </dd>
          </div>
        </dl>
        <div className="flex justify-end">
          <Button variant="outline" onClick={onAssignAnother}>
            {t("assign.assignAnother")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function PlatformAssignSubscription({
  organizationId,
  prefill,
}: PlatformAssignSubscriptionProps) {
  const t = useTranslations("platform");
  const tCommon = useTranslations("common");
  const [result, setResult] = useState<SubscriptionOverview | null>(null);
  const [formVersion, setFormVersion] = useState(0);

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

  const header = (
    <PageHeader
      eyebrow={t("assign.eyebrow")}
      title={t("assign.title")}
      description={t("assign.description", { organizationId })}
      actions={
        <Button variant="outline" asChild>
          <Link href="/platform/subscriptions">
            <ArrowLeft aria-hidden="true" />
            {t("assign.backToSubscriptions")}
          </Link>
        </Button>
      }
    />
  );

  if (result) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <AssignResultCard
          organizationId={organizationId}
          overview={result}
          onAssignAnother={() => {
            setResult(null);
            setFormVersion((value) => value + 1);
          }}
        />
      </div>
    );
  }

  if (plansQuery.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <Card aria-busy="true">
          <CardContent className="space-y-4 p-5">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-10 w-full" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (plansQuery.isError) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <Card>
          <ErrorState
            title={t("plans.errorTitle")}
            description={resolvePlatformError(plansQuery.error, t)}
            onRetry={() => void plansQuery.refetch()}
            retryLabel={tCommon("retry")}
          />
        </Card>
      </div>
    );
  }

  if (plans.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <Card>
          <EmptyState
            icon={Save}
            title={t("assign.noPlansTitle")}
            description={t("assign.noPlansDescription")}
            action={
              <Button asChild>
                <Link href="/platform/plans">{t("assign.createPlan")}</Link>
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const initialValues = resolveAssignInitialValues(prefill, plans);

  return (
    <div className="flex flex-col gap-6">
      {header}
      <AssignForm
        key={formVersion}
        organizationId={organizationId}
        plans={plans}
        initialValues={initialValues}
        onAssigned={setResult}
      />
    </div>
  );
}
