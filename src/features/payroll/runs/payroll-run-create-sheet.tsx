"use client";

import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { createPayrollRun } from "@/lib/api/payroll";
import { formatMonthShort, formatNumber } from "@/lib/utils/format";
import { getPayrollYears } from "../payroll-config";
import { resolvePayrollError } from "../payroll-errors";
import {
  createPayrollRunSchema,
  type PayrollRunFormValues,
} from "./payroll-runs-schemas";
import {
  defaultPayrollRunFormValues,
  getPayrollRunInvalidationKeys,
  payrollRunFormValuesToInput,
} from "./payroll-runs-utils";

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

interface PayrollRunFormProps {
  onOpenChange: (open: boolean) => void;
  onCreated?: () => void;
}

function PayrollRunForm({ onOpenChange, onCreated }: PayrollRunFormProps) {
  const t = useTranslations("payroll");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [createError, setCreateError] = useState<string | null>(null);

  const yearOptions = useMemo(() => getPayrollYears(), []);
  const schema = useMemo(() => createPayrollRunSchema(t), [t]);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PayrollRunFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: defaultPayrollRunFormValues(),
  });

  const mutation = useMutation({
    mutationFn: (values: PayrollRunFormValues) =>
      createPayrollRun(payrollRunFormValuesToInput(values)),
    onSuccess: async () => {
      setCreateError(null);
      await Promise.all(
        getPayrollRunInvalidationKeys().map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      toast.success(t("runForm.created"));
      onCreated?.();
      onOpenChange(false);
    },
    onError: (error) => {
      setCreateError(resolvePayrollError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const monthError = errors.month?.message;
  const yearError = errors.year?.message;
  const onSubmit = handleSubmit((values) => {
    setCreateError(null);
    mutation.mutate(values);
  });

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t("runForm.title")}</SheetTitle>
        <SheetDescription>{t("runForm.description")}</SheetDescription>
      </SheetHeader>
      <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          {createError ? (
            <Alert tone="danger">
              <AlertTitle>{t("runForm.errorTitle")}</AlertTitle>
              <AlertDescription>{createError}</AlertDescription>
            </Alert>
          ) : null}

          <FormField
            htmlFor="payroll-run-month"
            label={t("runForm.monthLabel")}
            required
            error={monthError}
          >
            <Controller
              control={control}
              name="month"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isPending}
                >
                  <SelectTrigger
                    id="payroll-run-month"
                    aria-label={t("runForm.monthLabel")}
                    aria-invalid={monthError ? true : undefined}
                    aria-describedby={fieldDescribedBy("payroll-run-month", monthError)}
                  >
                    <SelectValue placeholder={t("runForm.monthPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTHS.map((month) => (
                      <SelectItem key={month} value={String(month)}>
                        {formatMonthShort(month, locale)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>

          <FormField
            htmlFor="payroll-run-year"
            label={t("runForm.yearLabel")}
            required
            error={yearError}
          >
            <Controller
              control={control}
              name="year"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isPending}
                >
                  <SelectTrigger
                    id="payroll-run-year"
                    aria-label={t("runForm.yearLabel")}
                    aria-invalid={yearError ? true : undefined}
                    aria-describedby={fieldDescribedBy("payroll-run-year", yearError)}
                  >
                    <SelectValue placeholder={t("runForm.yearPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {yearOptions.map((year) => (
                      <SelectItem key={year} value={String(year)}>
                        {formatNumber(year, locale, { useGrouping: false })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>

          <p className="text-xs leading-relaxed text-muted-foreground">
            {t("runForm.hint")}
          </p>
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
              <Plus aria-hidden="true" />
            )}
            {isPending ? t("runForm.creating") : t("runForm.submit")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface PayrollRunCreateSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: () => void;
}

export function PayrollRunCreateSheet({
  open,
  onOpenChange,
  onCreated,
}: PayrollRunCreateSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {open ? (
          <PayrollRunForm onOpenChange={onOpenChange} onCreated={onCreated} />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
