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
import { Switch } from "@/components/ui/switch";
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
import { getWeekdayLabel } from "@/features/onboarding/onboarding-config";
import { createShift, updateShift } from "@/lib/api/shifts-holidays";
import { queryKeys } from "@/lib/queries/keys";
import { cn } from "@/lib/utils/cn";
import type { Shift } from "@/types/api";
import {
  SHIFT_BREAK_MAX_MINUTES,
  SHIFT_GRACE_MAX_MINUTES,
  SHIFT_WORKING_DAY_VALUES,
} from "./shift-config";
import { resolveShiftError } from "./shift-errors";
import { createShiftSchema, type ShiftFormValues } from "./shift-schemas";
import {
  formValuesToShiftInput,
  formValuesToUpdateShiftInput,
  normalizeWorkingDays,
  shiftToFormValues,
} from "./shift-utils";

interface ShiftFormProps {
  shift?: Shift | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (shift: Shift) => void;
}

function ShiftForm({ shift, onOpenChange, onSaved }: ShiftFormProps) {
  const t = useTranslations("shifts");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);

  const isEdit = Boolean(shift);
  const schema = useMemo(() => createShiftSchema(t), [t]);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ShiftFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: shiftToFormValues(shift),
  });

  const selectedWorkingDays = useWatch({ control, name: "workingDays" });
  const selectedIsActive = useWatch({ control, name: "isActive" });

  const mutation = useMutation({
    mutationFn: (values: ShiftFormValues) =>
      shift
        ? updateShift(shift.id, formValuesToUpdateShiftInput(values))
        : createShift(formValuesToShiftInput(values)),
    onSuccess: async (saved) => {
      setSaveError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.shifts.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.employees.all }),
      ]);
      toast.success(isEdit ? t("form.updated") : t("form.created"));
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolveShiftError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const onSubmit = handleSubmit((values) => {
    setSaveError(null);
    mutation.mutate(values);
  });

  const nameError = errors.name?.message;
  const startTimeError = errors.startTime?.message;
  const endTimeError = errors.endTime?.message;
  const breakMinutesError = errors.breakMinutes?.message;
  const graceMinutesError = errors.graceMinutes?.message;
  const workingDaysError = errors.workingDays?.message;

  return (
    <>
      <SheetHeader>
        <SheetTitle>{isEdit ? t("form.editTitle") : t("form.createTitle")}</SheetTitle>
        <SheetDescription>
          {isEdit
            ? t("form.editDescription", { name: shift?.name ?? "" })
            : t("form.createDescription")}
        </SheetDescription>
      </SheetHeader>
      <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          {saveError ? (
            <Alert tone="danger">
              <AlertTitle>{t("form.saveErrorTitle")}</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          ) : null}

          <FormField
            htmlFor="shift-name"
            label={t("form.nameLabel")}
            required
            error={nameError}
          >
            <Input
              id="shift-name"
              autoComplete="off"
              placeholder={t("form.namePlaceholder")}
              disabled={isPending}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={fieldDescribedBy("shift-name", nameError)}
              {...register("name")}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              htmlFor="shift-start-time"
              label={t("form.startTimeLabel")}
              required
              error={startTimeError}
              hint={t("form.timeHint")}
            >
              <Input
                id="shift-start-time"
                type="time"
                step={60}
                disabled={isPending}
                aria-invalid={startTimeError ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "shift-start-time",
                  startTimeError,
                  t("form.timeHint"),
                )}
                {...register("startTime")}
              />
            </FormField>

            <FormField
              htmlFor="shift-end-time"
              label={t("form.endTimeLabel")}
              required
              error={endTimeError}
              hint={t("form.timeHint")}
            >
              <Input
                id="shift-end-time"
                type="time"
                step={60}
                disabled={isPending}
                aria-invalid={endTimeError ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "shift-end-time",
                  endTimeError,
                  t("form.timeHint"),
                )}
                {...register("endTime")}
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              htmlFor="shift-break-minutes"
              label={t("form.breakMinutesLabel")}
              error={breakMinutesError}
              hint={t("form.breakMinutesHint", { max: SHIFT_BREAK_MAX_MINUTES })}
            >
              <Input
                id="shift-break-minutes"
                type="number"
                min={0}
                max={SHIFT_BREAK_MAX_MINUTES}
                step={1}
                inputMode="numeric"
                disabled={isPending}
                aria-invalid={breakMinutesError ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "shift-break-minutes",
                  breakMinutesError,
                  t("form.breakMinutesHint", { max: SHIFT_BREAK_MAX_MINUTES }),
                )}
                {...register("breakMinutes")}
              />
            </FormField>

            <FormField
              htmlFor="shift-grace-minutes"
              label={t("form.graceMinutesLabel")}
              error={graceMinutesError}
              hint={t("form.graceMinutesHint", { max: SHIFT_GRACE_MAX_MINUTES })}
            >
              <Input
                id="shift-grace-minutes"
                type="number"
                min={0}
                max={SHIFT_GRACE_MAX_MINUTES}
                step={1}
                inputMode="numeric"
                disabled={isPending}
                aria-invalid={graceMinutesError ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "shift-grace-minutes",
                  graceMinutesError,
                  t("form.graceMinutesHint", { max: SHIFT_GRACE_MAX_MINUTES }),
                )}
                {...register("graceMinutes")}
              />
            </FormField>
          </div>

          <fieldset
            aria-describedby={
              workingDaysError
                ? "shift-working-days-error"
                : "shift-working-days-hint"
            }
          >
            <legend className="text-sm font-medium leading-5 text-foreground">
              {t("form.workingDaysLabel")}
              <span className="ml-0.5 text-danger" aria-hidden="true">
                *
              </span>
            </legend>
            <Controller
              control={control}
              name="workingDays"
              render={({ field }) => (
                <div className="mt-2 flex flex-wrap gap-2">
                  {SHIFT_WORKING_DAY_VALUES.map((day) => {
                    const active = field.value.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        aria-pressed={active}
                        aria-label={getWeekdayLabel(day, locale, "long")}
                        disabled={isPending}
                        onClick={() => {
                          const next = active
                            ? field.value.filter((value) => value !== day)
                            : normalizeWorkingDays([...field.value, day]);
                          field.onChange(next);
                        }}
                        className={cn(
                          "inline-flex h-9 min-w-16 cursor-pointer items-center justify-center rounded-md border px-3 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50",
                          active
                            ? "border-primary bg-primary-soft text-primary"
                            : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground",
                        )}
                      >
                        {getWeekdayLabel(day, locale)}
                      </button>
                    );
                  })}
                </div>
              )}
            />
            {workingDaysError ? (
              <p
                id="shift-working-days-error"
                className="mt-1.5 text-xs font-medium leading-relaxed text-danger-strong"
              >
                {workingDaysError}
              </p>
            ) : (
              <p
                id="shift-working-days-hint"
                className="mt-1.5 text-xs leading-relaxed text-muted-foreground"
              >
                {t("form.workingDaysHint")}
              </p>
            )}
            <p className="sr-only" aria-live="polite">
              {t("form.workingDaysSelected", { count: selectedWorkingDays.length })}
            </p>
          </fieldset>

          <FormField
            htmlFor="shift-active"
            label={t("form.isActiveLabel")}
            hint={t("form.isActiveHint")}
          >
            <div className="flex items-center gap-3">
              <Controller
                control={control}
                name="isActive"
                render={({ field }) => (
                  <Switch
                    id="shift-active"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isPending}
                    aria-describedby={fieldDescribedBy(
                      "shift-active",
                      undefined,
                      t("form.isActiveHint"),
                    )}
                  />
                )}
              />
              <span className="text-sm text-muted-foreground">
                {selectedIsActive ? t("status.active") : t("status.inactive")}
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
              ? t("form.saving")
              : isEdit
                ? t("form.submitEdit")
                : t("form.submitCreate")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface ShiftFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shift?: Shift | null;
  onSaved?: (shift: Shift) => void;
}

export function ShiftFormSheet({
  open,
  onOpenChange,
  shift,
  onSaved,
}: ShiftFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {open ? (
          <ShiftForm
            key={shift?.id ?? "create"}
            shift={shift}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
