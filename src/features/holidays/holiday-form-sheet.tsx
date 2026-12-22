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
import { Input, Textarea } from "@/components/ui/input";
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
import { createHoliday, updateHoliday } from "@/lib/api/shifts-holidays";
import { queryKeys } from "@/lib/queries/keys";
import type { Holiday } from "@/types/api";
import { HOLIDAY_DESCRIPTION_MAX_LENGTH } from "./holiday-config";
import { resolveHolidayError } from "./holiday-errors";
import { createHolidaySchema, type HolidayFormValues } from "./holiday-schemas";
import {
  formValuesToHolidayInput,
  formValuesToUpdateHolidayInput,
  holidayToFormValues,
} from "./holiday-utils";

interface HolidayFormProps {
  holiday?: Holiday | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (holiday: Holiday) => void;
}

function HolidayForm({ holiday, onOpenChange, onSaved }: HolidayFormProps) {
  const t = useTranslations("holidays");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);

  const isEdit = Boolean(holiday);
  const schema = useMemo(() => createHolidaySchema(t), [t]);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<HolidayFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: holidayToFormValues(holiday),
  });

  const mutation = useMutation({
    mutationFn: (values: HolidayFormValues) =>
      holiday
        ? updateHoliday(holiday.id, formValuesToUpdateHolidayInput(values))
        : createHoliday(formValuesToHolidayInput(values)),
    onSuccess: async (saved) => {
      setSaveError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.holidays.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard }),
      ]);
      toast.success(isEdit ? t("form.updated") : t("form.created"));
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolveHolidayError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const onSubmit = handleSubmit((values) => {
    setSaveError(null);
    mutation.mutate(values);
  });

  const nameError = errors.name?.message;
  const dateError = errors.date?.message;
  const descriptionError = errors.description?.message;

  return (
    <>
      <SheetHeader>
        <SheetTitle>{isEdit ? t("form.editTitle") : t("form.createTitle")}</SheetTitle>
        <SheetDescription>
          {isEdit
            ? t("form.editDescription", { name: holiday?.name ?? "" })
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

          <FormField htmlFor="holiday-name" label={t("form.nameLabel")} required error={nameError}>
            <Input
              id="holiday-name"
              autoComplete="off"
              placeholder={t("form.namePlaceholder")}
              disabled={isPending}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={fieldDescribedBy("holiday-name", nameError)}
              {...register("name")}
            />
          </FormField>

          <FormField
            htmlFor="holiday-date"
            label={t("form.dateLabel")}
            required
            error={dateError}
            hint={t("form.dateHint")}
          >
            <Input
              id="holiday-date"
              type="date"
              disabled={isPending}
              aria-invalid={dateError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "holiday-date",
                dateError,
                t("form.dateHint"),
              )}
              {...register("date")}
            />
          </FormField>

          <FormField
            htmlFor="holiday-description"
            label={t("form.descriptionLabel")}
            error={descriptionError}
            hint={t("form.descriptionHint", { max: HOLIDAY_DESCRIPTION_MAX_LENGTH })}
          >
            <Textarea
              id="holiday-description"
              placeholder={t("form.descriptionPlaceholder")}
              rows={4}
              maxLength={HOLIDAY_DESCRIPTION_MAX_LENGTH}
              disabled={isPending}
              aria-invalid={descriptionError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "holiday-description",
                descriptionError,
                t("form.descriptionHint", { max: HOLIDAY_DESCRIPTION_MAX_LENGTH }),
              )}
              {...register("description")}
            />
          </FormField>

          <FormField
            htmlFor="holiday-optional"
            label={t("form.isOptionalLabel")}
            hint={t("form.isOptionalHint")}
          >
            <div className="flex items-center gap-3">
              <Controller
                control={control}
                name="isOptional"
                render={({ field }) => (
                  <Switch
                    id="holiday-optional"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isPending}
                    aria-describedby={fieldDescribedBy(
                      "holiday-optional",
                      undefined,
                      t("form.isOptionalHint"),
                    )}
                  />
                )}
              />
              <span className="text-sm text-muted-foreground">
                {t("directory.type.optional")}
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

interface HolidayFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  holiday?: Holiday | null;
  onSaved?: (holiday: Holiday) => void;
}

export function HolidayFormSheet({
  open,
  onOpenChange,
  holiday,
  onSaved,
}: HolidayFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {open ? (
          <HolidayForm
            key={holiday?.id ?? "create"}
            holiday={holiday}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
