"use client";

import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, CheckCircle2, Loader2 } from "lucide-react";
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
import { initializeLeaveBalances } from "@/lib/api/leave";
import { formatNumber } from "@/lib/utils/format";
import type { InitializeBalancesResult } from "@/types/api";
import { getLeaveBalanceYears } from "../leave-config";
import { resolveLeaveBalanceError } from "./leave-balances-errors";
import {
  createInitializeBalancesSchema,
  type InitializeBalancesFormValues,
} from "./leave-balances-schemas";
import {
  emptyInitializeBalancesFormValues,
  getLeaveBalanceInvalidationKeys,
  initializeBalancesFormValuesToInput,
} from "./leave-balances-utils";

interface InitializeBalancesFormProps {
  onOpenChange: (open: boolean) => void;
}

function InitializeBalancesForm({ onOpenChange }: InitializeBalancesFormProps) {
  const t = useTranslations("leaveBalances");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [initializeError, setInitializeError] = useState<string | null>(null);
  const [result, setResult] = useState<InitializeBalancesResult | null>(null);

  const yearOptions = useMemo(() => getLeaveBalanceYears(), []);
  const schema = useMemo(() => createInitializeBalancesSchema(t), [t]);
  const {
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<InitializeBalancesFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: emptyInitializeBalancesFormValues(new Date().getFullYear()),
  });

  const mutation = useMutation({
    mutationFn: (values: InitializeBalancesFormValues) =>
      initializeLeaveBalances(initializeBalancesFormValuesToInput(values)),
    onSuccess: async (saved) => {
      setInitializeError(null);
      setResult(saved);
      await Promise.all(
        getLeaveBalanceInvalidationKeys().map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      toast.success(
        t("initialize.successTitle", {
          year: formatNumber(saved.year, locale, { useGrouping: false }),
        }),
      );
    },
    onError: (error) => {
      setInitializeError(resolveLeaveBalanceError(error, t, locale));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const yearError = errors.year?.message;
  const onSubmit = handleSubmit((values) => {
    setInitializeError(null);
    mutation.mutate(values);
  });

  if (result) {
    const yearLabel = formatNumber(result.year, locale, { useGrouping: false });
    const stats = [
      { key: "created", label: t("initialize.created"), value: result.created },
      { key: "employees", label: t("initialize.employees"), value: result.employeeCount },
      { key: "leaveTypes", label: t("initialize.leaveTypes"), value: result.leaveTypeCount },
    ];
    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("initialize.title")}</SheetTitle>
          <SheetDescription>{t("initialize.description")}</SheetDescription>
        </SheetHeader>
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          <Alert tone="success">
            <CheckCircle2 aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              <AlertTitle>{t("initialize.successTitle", { year: yearLabel })}</AlertTitle>
              <AlertDescription>
                {result.created === 0
                  ? t("initialize.noneCreated")
                  : t("initialize.successDescription")}
              </AlertDescription>
            </div>
          </Alert>
          <dl className="grid gap-3 sm:grid-cols-3">
            {stats.map((stat) => (
              <div
                key={stat.key}
                className="rounded-lg border border-border bg-card p-4 text-center"
              >
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {stat.label}
                </dt>
                <dd className="mt-1 font-display text-2xl font-semibold tabular-nums text-foreground">
                  {formatNumber(stat.value, locale)}
                </dd>
              </div>
            ))}
          </dl>
        </SheetBody>
        <SheetFooter>
          <Button type="button" onClick={() => onOpenChange(false)}>
            {t("initialize.done")}
          </Button>
        </SheetFooter>
      </>
    );
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t("initialize.title")}</SheetTitle>
        <SheetDescription>{t("initialize.description")}</SheetDescription>
      </SheetHeader>
      <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          {initializeError ? (
            <Alert tone="danger">
              <AlertTitle>{t("initialize.errorTitle")}</AlertTitle>
              <AlertDescription>{initializeError}</AlertDescription>
            </Alert>
          ) : null}

          <FormField
            htmlFor="initialize-balances-year"
            label={t("initialize.yearLabel")}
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
                    id="initialize-balances-year"
                    aria-label={t("initialize.yearLabel")}
                    aria-invalid={yearError ? true : undefined}
                    aria-describedby={fieldDescribedBy(
                      "initialize-balances-year",
                      yearError,
                    )}
                  >
                    <SelectValue />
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
              <CalendarDays aria-hidden="true" />
            )}
            {isPending ? t("initialize.working") : t("initialize.submit")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface InitializeBalancesSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function InitializeBalancesSheet({
  open,
  onOpenChange,
}: InitializeBalancesSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {open ? <InitializeBalancesForm onOpenChange={onOpenChange} /> : null}
      </SheetContent>
    </Sheet>
  );
}
