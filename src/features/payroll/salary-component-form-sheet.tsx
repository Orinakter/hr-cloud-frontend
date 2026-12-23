"use client";

import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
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
import {
  createSalaryComponent,
  updateSalaryComponent,
} from "@/lib/api/payroll";
import { formatNumber } from "@/lib/utils/format";
import type { SalaryComponent } from "@/types/api";
import {
  CALCULATION_TYPE_VALUES,
  SALARY_COMPONENT_FIXED_MAX_CENTS,
  SALARY_COMPONENT_NAME_MAX_LENGTH,
  SALARY_COMPONENT_PERCENTAGE_MAX,
  SALARY_COMPONENT_PERCENTAGE_MIN,
  SALARY_COMPONENT_TYPE_VALUES,
  SALARY_COMPONENT_TYPE_FILTER_KEYS,
  isSalaryComponentTypeFilter,
} from "./payroll-config";
import { resolvePayrollError } from "./payroll-errors";
import {
  createSalaryComponentSchema,
  type SalaryComponentFormValues,
} from "./payroll-schemas";
import {
  getSalaryComponentInvalidationKeys,
  salaryComponentFormValuesToInput,
  salaryComponentToFormValues,
} from "./payroll-utils";

interface SalaryComponentFormProps {
  component?: SalaryComponent | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}

function SalaryComponentForm({
  component,
  onOpenChange,
  onSaved,
}: SalaryComponentFormProps) {
  const t = useTranslations("payroll");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);

  const isEdit = Boolean(component);
  const schema = useMemo(() => createSalaryComponentSchema(t), [t]);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<SalaryComponentFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: salaryComponentToFormValues(component),
  });

  const calculationType = useWatch({ control, name: "calculationType" });
  const isActive = useWatch({ control, name: "isActive" });
  const isFixed = calculationType === "FIXED";

  const mutation = useMutation({
    mutationFn: (values: SalaryComponentFormValues) => {
      const input = salaryComponentFormValuesToInput(values);
      return component
        ? updateSalaryComponent(component.id, input)
        : createSalaryComponent(input);
    },
    onSuccess: async () => {
      setSaveError(null);
      await Promise.all(
        getSalaryComponentInvalidationKeys().map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      toast.success(isEdit ? t("componentForm.updated") : t("componentForm.created"));
      onSaved?.();
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolvePayrollError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const onSubmit = handleSubmit((values) => {
    setSaveError(null);
    mutation.mutate(values);
  });

  const nameError = errors.name?.message;
  const fixedAmountError = errors.fixedAmount?.message;
  const percentageError = errors.percentage?.message;

  const fixedHint = t("componentForm.fixedAmountHint", {
    max: formatNumber(SALARY_COMPONENT_FIXED_MAX_CENTS / 100, locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }),
  });
  const percentageHint = t("componentForm.percentageHint", {
    min: formatNumber(SALARY_COMPONENT_PERCENTAGE_MIN, locale),
    max: formatNumber(SALARY_COMPONENT_PERCENTAGE_MAX, locale),
  });

  return (
    <>
      <SheetHeader>
        <SheetTitle>
          {isEdit ? t("componentForm.editTitle") : t("componentForm.createTitle")}
        </SheetTitle>
        <SheetDescription>
          {isEdit && component
            ? t("componentForm.editDescription", { name: component.name })
            : t("componentForm.createDescription")}
        </SheetDescription>
      </SheetHeader>
      <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          {saveError ? (
            <Alert tone="danger">
              <AlertTitle>{t("componentForm.saveErrorTitle")}</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          ) : null}

          <FormField
            htmlFor="salary-component-name"
            label={t("componentForm.nameLabel")}
            required
            error={nameError}
          >
            <Input
              id="salary-component-name"
              autoComplete="off"
              placeholder={t("componentForm.namePlaceholder")}
              maxLength={SALARY_COMPONENT_NAME_MAX_LENGTH}
              disabled={isPending}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={fieldDescribedBy("salary-component-name", nameError)}
              {...register("name")}
            />
          </FormField>

          <FormField
            htmlFor="salary-component-type"
            label={t("componentForm.typeLabel")}
            required
          >
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(value) => {
                    if (isSalaryComponentTypeFilter(value) && value !== "all") {
                      field.onChange(value);
                    }
                  }}
                  disabled={isPending}
                >
                  <SelectTrigger
                    id="salary-component-type"
                    aria-label={t("componentForm.typeLabel")}
                  >
                    <SelectValue placeholder={t("componentForm.typePlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {SALARY_COMPONENT_TYPE_VALUES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(SALARY_COMPONENT_TYPE_FILTER_KEYS[value])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>

          <FormField
            htmlFor="salary-component-calculation-type"
            label={t("componentForm.calculationTypeLabel")}
            required
          >
            <Controller
              control={control}
              name="calculationType"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(value) => {
                    if (value === "FIXED" || value === "PERCENTAGE") {
                      field.onChange(value);
                    }
                  }}
                  disabled={isPending}
                >
                  <SelectTrigger
                    id="salary-component-calculation-type"
                    aria-label={t("componentForm.calculationTypeLabel")}
                  >
                    <SelectValue placeholder={t("componentForm.calculationTypePlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {CALCULATION_TYPE_VALUES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {value === "FIXED"
                          ? t("componentForm.calculationFixed")
                          : t("componentForm.calculationPercentage")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>

          {isFixed ? (
            <FormField
              htmlFor="salary-component-fixed-amount"
              label={t("componentForm.fixedAmountLabel")}
              required
              error={fixedAmountError}
              hint={fixedHint}
            >
              <Input
                id="salary-component-fixed-amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder={t("componentForm.fixedAmountPlaceholder")}
                disabled={isPending}
                aria-invalid={fixedAmountError ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "salary-component-fixed-amount",
                  fixedAmountError,
                  fixedHint,
                )}
                {...register("fixedAmount")}
              />
            </FormField>
          ) : (
            <FormField
              htmlFor="salary-component-percentage"
              label={t("componentForm.percentageLabel")}
              required
              error={percentageError}
              hint={percentageHint}
            >
              <Input
                id="salary-component-percentage"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder={t("componentForm.percentagePlaceholder")}
                disabled={isPending}
                aria-invalid={percentageError ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "salary-component-percentage",
                  percentageError,
                  percentageHint,
                )}
                {...register("percentage")}
              />
            </FormField>
          )}

          <FormField
            htmlFor="salary-component-active"
            label={t("componentForm.activeLabel")}
            hint={t("componentForm.activeHint")}
          >
            <div className="flex items-center gap-3">
              <Controller
                control={control}
                name="isActive"
                render={({ field }) => (
                  <Switch
                    id="salary-component-active"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isPending}
                    aria-describedby={fieldDescribedBy(
                      "salary-component-active",
                      undefined,
                      t("componentForm.activeHint"),
                    )}
                  />
                )}
              />
              <span className="text-sm text-muted-foreground">
                {isActive ? t("componentForm.activeOn") : t("componentForm.activeOff")}
              </span>
            </div>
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
              ? t("componentForm.saving")
              : isEdit
                ? t("componentForm.submitEdit")
                : t("componentForm.submitCreate")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface SalaryComponentFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  component?: SalaryComponent | null;
  onSaved?: () => void;
}

export function SalaryComponentFormSheet({
  open,
  onOpenChange,
  component,
  onSaved,
}: SalaryComponentFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {open ? (
          <SalaryComponentForm
            component={component}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
