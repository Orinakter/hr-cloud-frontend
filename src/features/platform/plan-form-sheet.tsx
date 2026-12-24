"use client";

import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Textarea } from "@/components/ui/input";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { createPlatformPlan, updatePlatformPlan } from "@/lib/api/billing";
import { queryKeys } from "@/lib/queries/keys";
import { PLAN_FEATURE_LABEL_KEYS } from "@/lib/utils/plans";
import type { FeatureKey, PlatformPlan } from "@/types/api";
import {
  PLATFORM_FEATURE_VALUES,
  PLATFORM_PLAN_CODE_MAX_LENGTH,
  PLATFORM_PLAN_DESCRIPTION_MAX_LENGTH,
  PLATFORM_PLAN_NAME_MAX_LENGTH,
  buildCreatePlanInput,
  buildUpdatePlanInput,
  createEmptyPlanFormValues,
  planToFormValues,
} from "./platform-config";
import { resolvePlatformError } from "./platform-errors";
import {
  createPlatformPlanSchema,
  type PlatformPlanSchemaValues,
} from "./platform-schemas";

interface PlanFormProps {
  plan?: PlatformPlan | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (plan: PlatformPlan) => void;
}

function PlanForm({ plan, onOpenChange, onSaved }: PlanFormProps) {
  const t = useTranslations("platform");
  const tCommon = useTranslations("common");
  const tPricing = useTranslations("pricingPage");
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);
  const isEdit = Boolean(plan);

  const schema = useMemo(() => createPlatformPlanSchema(t), [t]);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<PlatformPlanSchemaValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: plan ? planToFormValues(plan) : createEmptyPlanFormValues(),
  });

  const mutation = useMutation({
    mutationFn: (values: PlatformPlanSchemaValues) =>
      plan
        ? updatePlatformPlan(plan.id, buildUpdatePlanInput(values))
        : createPlatformPlan(buildCreatePlanInput(values)),
    onSuccess: async (saved) => {
      setSaveError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.platform.plans }),
        queryClient.invalidateQueries({ queryKey: queryKeys.platform.subscriptionsAll }),
        queryClient.invalidateQueries({ queryKey: queryKeys.plans.all }),
      ]);
      toast.success(isEdit ? t("plans.updatedPlan") : t("plans.createdPlan"));
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolvePlatformError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;

  const codeError = errors.code?.message;
  const nameError = errors.name?.message;
  const descriptionError = errors.description?.message;
  const maxEmployeesError = errors.maxEmployees?.message;
  const maxStorageMbError = errors.maxStorageMb?.message;
  const maxAdminSeatsError = errors.maxAdminSeats?.message;
  const sortOrderError = errors.sortOrder?.message;
  const featuresError =
    typeof errors.features?.message === "string" ? errors.features.message : undefined;

  const featureLabel = (feature: FeatureKey) =>
    tPricing(PLAN_FEATURE_LABEL_KEYS[feature] as Parameters<typeof tPricing>[0]);

  return (
    <>
      <SheetHeader>
        <SheetTitle>
          {isEdit ? t("plans.form.editTitle") : t("plans.form.createTitle")}
        </SheetTitle>
        <SheetDescription>
          {isEdit && plan
            ? t("plans.form.editDescription", { name: plan.name, code: plan.code })
            : t("plans.form.createDescription")}
        </SheetDescription>
      </SheetHeader>
      <form
        noValidate
        onSubmit={handleSubmit((values) => {
          setSaveError(null);
          mutation.mutate(values);
        })}
        className="flex min-h-0 flex-1 flex-col"
      >
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          {saveError ? (
            <Alert tone="danger">
              <AlertTitle>{t("plans.form.saveErrorTitle")}</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              htmlFor="plan-code"
              label={t("plans.form.codeLabel")}
              required={!isEdit}
              error={codeError}
              hint={
                isEdit ? t("plans.form.codeLockedHint") : t("plans.form.codeHint")
              }
            >
              <Input
                id="plan-code"
                autoComplete="off"
                maxLength={PLATFORM_PLAN_CODE_MAX_LENGTH}
                readOnly={isEdit}
                disabled={isPending}
                className={isEdit ? "bg-surface-secondary font-mono uppercase" : "font-mono uppercase"}
                aria-invalid={codeError ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "plan-code",
                  codeError,
                  isEdit ? t("plans.form.codeLockedHint") : t("plans.form.codeHint"),
                )}
                {...register("code")}
              />
            </FormField>

            <FormField
              htmlFor="plan-name"
              label={t("plans.form.nameLabel")}
              required
              error={nameError}
            >
              <Input
                id="plan-name"
                autoComplete="off"
                maxLength={PLATFORM_PLAN_NAME_MAX_LENGTH}
                disabled={isPending}
                aria-invalid={nameError ? true : undefined}
                aria-describedby={fieldDescribedBy("plan-name", nameError)}
                {...register("name")}
              />
            </FormField>
          </div>

          <FormField
            htmlFor="plan-description"
            label={t("plans.form.descriptionLabel")}
            error={descriptionError}
          >
            <Textarea
              id="plan-description"
              maxLength={PLATFORM_PLAN_DESCRIPTION_MAX_LENGTH}
              disabled={isPending}
              aria-invalid={descriptionError ? true : undefined}
              aria-describedby={fieldDescribedBy("plan-description", descriptionError)}
              {...register("description")}
            />
          </FormField>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-foreground">
              {t("plans.form.limitsTitle")}
            </legend>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t("plans.form.limitHint")}
            </p>
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField
                htmlFor="plan-max-employees"
                label={t("plans.form.maxEmployeesLabel")}
                error={maxEmployeesError}
              >
                <Input
                  id="plan-max-employees"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  disabled={isPending}
                  aria-invalid={maxEmployeesError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "plan-max-employees",
                    maxEmployeesError,
                  )}
                  {...register("maxEmployees")}
                />
              </FormField>
              <FormField
                htmlFor="plan-max-storage"
                label={t("plans.form.maxStorageMbLabel")}
                error={maxStorageMbError}
              >
                <Input
                  id="plan-max-storage"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  disabled={isPending}
                  aria-invalid={maxStorageMbError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "plan-max-storage",
                    maxStorageMbError,
                  )}
                  {...register("maxStorageMb")}
                />
              </FormField>
              <FormField
                htmlFor="plan-max-admins"
                label={t("plans.form.maxAdminSeatsLabel")}
                error={maxAdminSeatsError}
              >
                <Input
                  id="plan-max-admins"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  disabled={isPending}
                  aria-invalid={maxAdminSeatsError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "plan-max-admins",
                    maxAdminSeatsError,
                  )}
                  {...register("maxAdminSeats")}
                />
              </FormField>
            </div>
          </fieldset>

          <FormField
            htmlFor="plan-sort-order"
            label={t("plans.form.sortOrderLabel")}
            hint={t("plans.form.sortOrderHint")}
            error={sortOrderError}
            className="sm:max-w-xs"
          >
            <Input
              id="plan-sort-order"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              disabled={isPending}
              aria-invalid={sortOrderError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "plan-sort-order",
                sortOrderError,
                t("plans.form.sortOrderHint"),
              )}
              {...register("sortOrder")}
            />
          </FormField>

          <FormField
            htmlFor="plan-features"
            label={t("plans.form.featuresLabel")}
            hint={t("plans.form.featuresHint")}
            error={featuresError}
          >
            <Controller
              control={control}
              name="features"
              render={({ field }) => (
                <div
                  id="plan-features"
                  role="group"
                  aria-label={t("plans.form.featuresLabel")}
                  aria-describedby={fieldDescribedBy(
                    "plan-features",
                    featuresError,
                    t("plans.form.featuresHint"),
                  )}
                  className="grid gap-2 sm:grid-cols-2"
                >
                  {PLATFORM_FEATURE_VALUES.map((feature) => {
                    const inputId = `plan-feature-${feature}`;
                    const checked = field.value.includes(feature);
                    return (
                      <div
                        key={feature}
                        className="flex items-start gap-2.5 rounded-md border border-border bg-surface px-3 py-2"
                      >
                        <Checkbox
                          id={inputId}
                          checked={checked}
                          disabled={isPending}
                          onCheckedChange={(next) => {
                            const nextValue = next
                              ? [...field.value, feature]
                              : field.value.filter((item) => item !== feature);
                            field.onChange(nextValue);
                          }}
                        />
                        <label
                          htmlFor={inputId}
                          className="cursor-pointer text-sm leading-5 text-foreground"
                        >
                          {featureLabel(feature)}
                        </label>
                      </div>
                    );
                  })}
                </div>
              )}
            />
          </FormField>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-foreground">
              {t("plans.form.availabilityTitle")}
            </legend>
            <div className="space-y-4 rounded-lg border border-border p-3">
              <FormField
                htmlFor="plan-active"
                label={t("plans.form.activeLabel")}
                hint={t("plans.form.activeHint")}
              >
                <Controller
                  control={control}
                  name="isActive"
                  render={({ field }) => (
                    <Switch
                      id="plan-active"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={isPending}
                      aria-describedby={fieldDescribedBy(
                        "plan-active",
                        undefined,
                        t("plans.form.activeHint"),
                      )}
                    />
                  )}
                />
              </FormField>
              <FormField
                htmlFor="plan-public"
                label={t("plans.form.publicLabel")}
                hint={t("plans.form.publicHint")}
              >
                <Controller
                  control={control}
                  name="isPublic"
                  render={({ field }) => (
                    <Switch
                      id="plan-public"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={isPending}
                      aria-describedby={fieldDescribedBy(
                        "plan-public",
                        undefined,
                        t("plans.form.publicHint"),
                      )}
                    />
                  )}
                />
              </FormField>
              <FormField
                htmlFor="plan-contact-sales"
                label={t("plans.form.contactSalesLabel")}
                hint={t("plans.form.contactSalesHint")}
              >
                <Controller
                  control={control}
                  name="contactSales"
                  render={({ field }) => (
                    <Switch
                      id="plan-contact-sales"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={isPending}
                      aria-describedby={fieldDescribedBy(
                        "plan-contact-sales",
                        undefined,
                        t("plans.form.contactSalesHint"),
                      )}
                    />
                  )}
                />
              </FormField>
            </div>
          </fieldset>
        </SheetBody>
        <SheetFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            {tCommon("cancel")}
          </Button>
          <Button type="submit" disabled={isPending} aria-busy={isPending || undefined}>
            {isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            {isPending
              ? t("plans.form.submitting")
              : isEdit
                ? t("plans.form.submitEdit")
                : t("plans.form.submitCreate")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface PlanFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan?: PlatformPlan | null;
  onSaved?: (plan: PlatformPlan) => void;
}

export function PlanFormSheet({
  open,
  onOpenChange,
  plan,
  onSaved,
}: PlanFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-xl">
        {open ? (
          <PlanForm
            key={plan ? plan.id : "new"}
            plan={plan}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
