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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { createPlatformPrice, updatePlatformPrice } from "@/lib/api/billing";
import { queryKeys } from "@/lib/queries/keys";
import type { PlatformPlan, PlatformPlanPrice } from "@/types/api";
import {
  PLATFORM_BILLING_CYCLE_VALUES,
  PLATFORM_STRIPE_PRICE_ID_MAX_LENGTH,
  buildCreatePriceInput,
  buildUpdatePriceInput,
  createEmptyPriceFormValues,
  priceToFormValues,
} from "./platform-config";
import { resolvePlatformError } from "./platform-errors";
import {
  createPlatformPriceSchema,
  type PlatformPriceSchemaValues,
} from "./platform-schemas";

interface PriceFormProps {
  plan: PlatformPlan;
  price?: PlatformPlanPrice | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (price: PlatformPlanPrice) => void;
}

function PriceForm({ plan, price, onOpenChange, onSaved }: PriceFormProps) {
  const t = useTranslations("platform");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);
  const isEdit = Boolean(price);

  const schema = useMemo(() => createPlatformPriceSchema(t), [t]);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<PlatformPriceSchemaValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: price ? priceToFormValues(price) : createEmptyPriceFormValues(),
  });

  const mutation = useMutation({
    mutationFn: (values: PlatformPriceSchemaValues) =>
      price
        ? updatePlatformPrice(price.id, buildUpdatePriceInput(values))
        : createPlatformPrice(plan.id, buildCreatePriceInput(values)),
    onSuccess: async (saved) => {
      setSaveError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.platform.plans }),
        queryClient.invalidateQueries({ queryKey: queryKeys.plans.all }),
      ]);
      toast.success(isEdit ? t("plans.updatedPrice") : t("plans.createdPrice"));
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolvePlatformError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const cycleError = errors.billingCycle?.message;
  const currencyError = errors.currency?.message;
  const amountError = errors.amount?.message;
  const stripePriceIdError = errors.stripePriceId?.message;

  return (
    <>
      <SheetHeader>
        <SheetTitle>
          {isEdit ? t("plans.priceForm.editTitle") : t("plans.priceForm.createTitle")}
        </SheetTitle>
        <SheetDescription>
          {isEdit && price
            ? t("plans.priceForm.editDescription", {
                plan: plan.name,
                cycle: t(`plans.cycles.${price.billingCycle}`),
                currency: price.currency,
              })
            : t("plans.priceForm.createDescription", { plan: plan.name })}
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
              <AlertTitle>{t("plans.priceForm.saveErrorTitle")}</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              htmlFor="price-billing-cycle"
              label={t("plans.priceForm.cycleLabel")}
              required
              error={cycleError}
              hint={isEdit ? t("plans.priceForm.cycleLockedHint") : undefined}
            >
              <Controller
                control={control}
                name="billingCycle"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={isPending || isEdit}
                  >
                    <SelectTrigger
                      id="price-billing-cycle"
                      aria-label={t("plans.priceForm.cycleLabel")}
                      aria-invalid={cycleError ? true : undefined}
                      aria-describedby={fieldDescribedBy(
                        "price-billing-cycle",
                        cycleError,
                        isEdit ? t("plans.priceForm.cycleLockedHint") : undefined,
                      )}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PLATFORM_BILLING_CYCLE_VALUES.map((cycle) => (
                        <SelectItem key={cycle} value={cycle}>
                          {t(`plans.cycles.${cycle}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>

            <FormField
              htmlFor="price-currency"
              label={t("plans.priceForm.currencyLabel")}
              required
              error={currencyError}
              hint={
                isEdit
                  ? t("plans.priceForm.cycleLockedHint")
                  : t("plans.priceForm.currencyHint")
              }
            >
              <Input
                id="price-currency"
                autoComplete="off"
                maxLength={3}
                readOnly={isEdit}
                disabled={isPending}
                className={
                  isEdit
                    ? "bg-surface-secondary font-mono uppercase"
                    : "font-mono uppercase"
                }
                aria-invalid={currencyError ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "price-currency",
                  currencyError,
                  isEdit
                    ? t("plans.priceForm.cycleLockedHint")
                    : t("plans.priceForm.currencyHint"),
                )}
                {...register("currency")}
              />
            </FormField>
          </div>

          <FormField
            htmlFor="price-amount"
            label={t("plans.priceForm.amountLabel")}
            required
            hint={t("plans.priceForm.amountHint")}
            error={amountError}
          >
            <Input
              id="price-amount"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              disabled={isPending}
              aria-invalid={amountError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "price-amount",
                amountError,
                t("plans.priceForm.amountHint"),
              )}
              {...register("amount")}
            />
          </FormField>

          <FormField
            htmlFor="price-stripe-id"
            label={t("plans.priceForm.stripePriceIdLabel")}
            hint={t("plans.priceForm.stripePriceIdHint")}
            error={stripePriceIdError}
          >
            <Input
              id="price-stripe-id"
              autoComplete="off"
              maxLength={PLATFORM_STRIPE_PRICE_ID_MAX_LENGTH}
              className="font-mono text-xs"
              disabled={isPending}
              aria-invalid={stripePriceIdError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "price-stripe-id",
                stripePriceIdError,
                t("plans.priceForm.stripePriceIdHint"),
              )}
              {...register("stripePriceId")}
            />
          </FormField>

          <FormField
            htmlFor="price-active"
            label={t("plans.priceForm.activeLabel")}
            hint={t("plans.priceForm.activeHint")}
          >
            <Controller
              control={control}
              name="isActive"
              render={({ field }) => (
                <Switch
                  id="price-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={isPending}
                  aria-describedby={fieldDescribedBy(
                    "price-active",
                    undefined,
                    t("plans.priceForm.activeHint"),
                  )}
                />
              )}
            />
          </FormField>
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
              ? t("plans.priceForm.submitting")
              : isEdit
                ? t("plans.priceForm.submitEdit")
                : t("plans.priceForm.submitCreate")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface PriceFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: PlatformPlan | null;
  price?: PlatformPlanPrice | null;
  onSaved?: (price: PlatformPlanPrice) => void;
}

export function PriceFormSheet({
  open,
  onOpenChange,
  plan,
  price,
  onSaved,
}: PriceFormSheetProps) {
  return (
    <Sheet open={open && Boolean(plan)} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {open && plan ? (
          <PriceForm
            key={price ? price.id : `new-${plan.id}`}
            plan={plan}
            price={price}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
