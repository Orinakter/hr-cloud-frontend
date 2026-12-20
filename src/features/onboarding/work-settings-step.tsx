"use client";

import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { LOCALE_LABELS, LOCALES, type Locale } from "@/i18n/routing";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { updateOrganizationSettings } from "@/lib/api/organization";
import { queryKeys } from "@/lib/queries/keys";
import { cn } from "@/lib/utils/cn";
import {
  CURRENCY_CODES,
  DATE_FORMATS,
  FISCAL_MONTHS,
  WEEKDAYS,
  formatWithDatePattern,
  getCurrencyLabel,
  getMonthLabel,
  getTimeZoneOptions,
  getWeekdayLabel,
  isDateFormatValue,
  isSupportedLocaleValue,
} from "./onboarding-config";
import { resolveOnboardingError } from "./onboarding-errors";
import { createSettingsSchema, type SettingsFormValues } from "./onboarding-schemas";
import type { DateFormat, OrganizationSettings } from "@/types/api";

interface WorkSettingsStepProps {
  settings: OrganizationSettings | null;
  canEdit: boolean;
  onSaved: () => void;
  onBack: () => void;
  onSkip: () => void;
}

/** Deterministic reference date so date-format previews match during hydration. */
const PREVIEW_DATE = new Date(2026, 11, 31);

function defaultSettings(settings: OrganizationSettings | null, locale: Locale): SettingsFormValues {
  const workingDays = settings?.workingDays?.length
    ? [...new Set(settings.workingDays)].sort((a, b) => a - b)
    : [1, 2, 3, 4, 5];
  return {
    currency: (settings?.currency ?? "USD").toUpperCase(),
    timezone: settings?.timezone ?? "UTC",
    locale: settings?.locale ?? locale,
    dateFormat: settings?.dateFormat ?? "YYYY-MM-DD",
    weekStartDay: settings?.weekStartDay ?? 1,
    fiscalYearStartMonth: settings?.fiscalYearStartMonth ?? 1,
    workingDays,
  };
}

export function WorkSettingsStep({
  settings,
  canEdit,
  onSaved,
  onBack,
  onSkip,
}: WorkSettingsStepProps) {
  const t = useTranslations("onboarding");
  const uiLocale = useLocale();
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);

  const schema = useMemo(() => createSettingsSchema(t), [t]);
  const zones = useMemo(() => getTimeZoneOptions(), []);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: defaultSettings(
      settings,
      isSupportedLocaleValue(uiLocale) ? uiLocale : "en",
    ),
  });

  const selectedCurrency = useWatch({ control, name: "currency" });
  const selectedDateFormat = useWatch({ control, name: "dateFormat" });
  const selectedWorkingDays = useWatch({ control, name: "workingDays" });

  const currencyOptions = useMemo(() => {
    const known = new Set<string>(CURRENCY_CODES);
    if (selectedCurrency) {
      known.add(selectedCurrency.toUpperCase());
    }
    return [...known];
  }, [selectedCurrency]);

  const mutation = useMutation({
    mutationFn: (values: SettingsFormValues) =>
      updateOrganizationSettings({
        currency: values.currency.trim().toUpperCase(),
        timezone: values.timezone.trim(),
        locale: values.locale,
        dateFormat: values.dateFormat,
        weekStartDay: values.weekStartDay,
        fiscalYearStartMonth: values.fiscalYearStartMonth,
        workingDays: [...new Set(values.workingDays)].sort((a, b) => a - b),
      }),
    onSuccess: async () => {
      setSaveError(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.organization.detail });
      toast.success(t("settings.saved"));
      onSaved();
    },
    onError: (error) => {
      setSaveError(resolveOnboardingError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;

  const onSubmit = handleSubmit((values) => {
    setSaveError(null);
    mutation.mutate(values);
  });

  const currencyError = errors.currency?.message;
  const timezoneError = errors.timezone?.message;
  const localeError = errors.locale?.message;
  const dateFormatError = errors.dateFormat?.message;
  const weekStartError = errors.weekStartDay?.message;
  const fiscalMonthError = errors.fiscalYearStartMonth?.message;
  const workingDaysError = errors.workingDays?.message;

  const previewSample =
    selectedDateFormat && isDateFormatValue(selectedDateFormat)
      ? formatWithDatePattern(PREVIEW_DATE, selectedDateFormat)
      : null;

  return (
    <Card>
      <CardHeader>
        <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
          {t("settings.title")}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("settings.description")}</p>
      </CardHeader>
      <CardContent>
        {!canEdit ? (
          <Alert tone="neutral" className="mb-5">
            <AlertDescription>{t("readOnly.settings")}</AlertDescription>
          </Alert>
        ) : null}

        {saveError ? (
          <Alert tone="danger" className="mb-5">
            <AlertTitle>{t("settings.errorTitle")}</AlertTitle>
            <AlertDescription>{saveError}</AlertDescription>
          </Alert>
        ) : null}

        <form noValidate onSubmit={onSubmit} className="space-y-4" aria-busy={isPending || undefined}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              htmlFor="onboarding-settings-currency"
              label={t("settings.currencyLabel")}
              error={currencyError}
              hint={currencyError ? undefined : t("settings.currencyHint")}
            >
              <Controller
                control={control}
                name="currency"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={!canEdit || isPending}>
                    <SelectTrigger
                      id="onboarding-settings-currency"
                      aria-label={t("settings.currencyLabel")}
                      aria-invalid={currencyError ? true : undefined}
                      aria-describedby={fieldDescribedBy(
                        "onboarding-settings-currency",
                        currencyError,
                        t("settings.currencyHint"),
                      )}
                      onBlur={field.onBlur}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {currencyOptions.map((code) => (
                        <SelectItem key={code} value={code}>
                          {getCurrencyLabel(code, uiLocale)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>

            <FormField
              htmlFor="onboarding-settings-locale"
              label={t("settings.localeLabel")}
              error={localeError}
              hint={localeError ? undefined : t("settings.localeHint")}
            >
              <Controller
                control={control}
                name="locale"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      if (isSupportedLocaleValue(value)) {
                        field.onChange(value);
                      }
                    }}
                    disabled={!canEdit || isPending}
                  >
                    <SelectTrigger
                      id="onboarding-settings-locale"
                      aria-label={t("settings.localeLabel")}
                      aria-invalid={localeError ? true : undefined}
                      aria-describedby={fieldDescribedBy(
                        "onboarding-settings-locale",
                        localeError,
                        t("settings.localeHint"),
                      )}
                      onBlur={field.onBlur}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {LOCALES.map((option) => (
                        <SelectItem key={option} value={option} lang={option}>
                          {LOCALE_LABELS[option]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
          </div>

          <FormField
            htmlFor="onboarding-settings-timezone"
            label={t("settings.timezoneLabel")}
            error={timezoneError}
            hint={timezoneError ? undefined : t("settings.timezoneHint")}
          >
            <Input
              id="onboarding-settings-timezone"
              list="onboarding-timezone-options"
              autoComplete="off"
              spellCheck={false}
              placeholder="Asia/Dhaka"
              disabled={!canEdit || isPending}
              aria-invalid={timezoneError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "onboarding-settings-timezone",
                timezoneError,
                t("settings.timezoneHint"),
              )}
              {...register("timezone")}
            />
            <datalist id="onboarding-timezone-options">
              {zones.map((zone) => (
                <option key={zone} value={zone} />
              ))}
            </datalist>
          </FormField>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              htmlFor="onboarding-settings-date-format"
              label={t("settings.dateFormatLabel")}
              error={dateFormatError}
              hint={
                dateFormatError
                  ? undefined
                  : previewSample
                    ? t("settings.dateFormatHint", { sample: previewSample })
                    : undefined
              }
            >
              <Controller
                control={control}
                name="dateFormat"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      if (isDateFormatValue(value)) {
                        field.onChange(value as DateFormat);
                      }
                    }}
                    disabled={!canEdit || isPending}
                  >
                    <SelectTrigger
                      id="onboarding-settings-date-format"
                      aria-label={t("settings.dateFormatLabel")}
                      aria-invalid={dateFormatError ? true : undefined}
                      aria-describedby={fieldDescribedBy(
                        "onboarding-settings-date-format",
                        dateFormatError,
                        previewSample ? t("settings.dateFormatHint", { sample: previewSample }) : undefined,
                      )}
                      onBlur={field.onBlur}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DATE_FORMATS.map((format) => (
                        <SelectItem key={format} value={format}>
                          {format}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>

            <FormField
              htmlFor="onboarding-settings-week-start"
              label={t("settings.weekStartLabel")}
              error={weekStartError}
            >
              <Controller
                control={control}
                name="weekStartDay"
                render={({ field }) => (
                  <Select
                    value={String(field.value)}
                    onValueChange={(value) => {
                      const parsed = Number.parseInt(value, 10);
                      if (WEEKDAYS.includes(parsed)) {
                        field.onChange(parsed);
                      }
                    }}
                    disabled={!canEdit || isPending}
                  >
                    <SelectTrigger
                      id="onboarding-settings-week-start"
                      aria-label={t("settings.weekStartLabel")}
                      aria-invalid={weekStartError ? true : undefined}
                      aria-describedby={fieldDescribedBy("onboarding-settings-week-start", weekStartError)}
                      onBlur={field.onBlur}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {WEEKDAYS.map((day) => (
                        <SelectItem key={day} value={String(day)}>
                          {getWeekdayLabel(day, uiLocale, "long")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>

            <FormField
              htmlFor="onboarding-settings-fiscal-month"
              label={t("settings.fiscalMonthLabel")}
              error={fiscalMonthError}
            >
              <Controller
                control={control}
                name="fiscalYearStartMonth"
                render={({ field }) => (
                  <Select
                    value={String(field.value)}
                    onValueChange={(value) => {
                      const parsed = Number.parseInt(value, 10);
                      if (FISCAL_MONTHS.includes(parsed)) {
                        field.onChange(parsed);
                      }
                    }}
                    disabled={!canEdit || isPending}
                  >
                    <SelectTrigger
                      id="onboarding-settings-fiscal-month"
                      aria-label={t("settings.fiscalMonthLabel")}
                      aria-invalid={fiscalMonthError ? true : undefined}
                      aria-describedby={fieldDescribedBy("onboarding-settings-fiscal-month", fiscalMonthError)}
                      onBlur={field.onBlur}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FISCAL_MONTHS.map((month) => (
                        <SelectItem key={month} value={String(month)}>
                          {getMonthLabel(month, uiLocale)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
          </div>

          <fieldset
            aria-describedby={
              workingDaysError
                ? "onboarding-settings-working-days-error"
                : "onboarding-settings-working-days-hint"
            }
          >
            <legend className="text-sm font-medium leading-5 text-foreground">
              {t("settings.workingDaysLabel")}
            </legend>
            <Controller
              control={control}
              name="workingDays"
              render={({ field }) => (
                <div className="mt-2 flex flex-wrap gap-2">
                  {WEEKDAYS.map((day) => {
                    const label = getWeekdayLabel(day, uiLocale);
                    const active = field.value.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        aria-pressed={active}
                        aria-label={getWeekdayLabel(day, uiLocale, "long")}
                        disabled={!canEdit || isPending}
                        onClick={() => {
                          const next = active
                            ? field.value.filter((value: number) => value !== day)
                            : [...field.value, day].sort((a, b) => a - b);
                          field.onChange(next);
                        }}
                        className={cn(
                          "inline-flex h-9 min-w-16 cursor-pointer items-center justify-center rounded-md border px-3 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50",
                          active
                            ? "border-primary bg-primary-soft text-primary"
                            : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground",
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}
            />
            {workingDaysError ? (
              <p
                id="onboarding-settings-working-days-error"
                className="mt-1.5 text-xs font-medium leading-relaxed text-danger-strong"
              >
                {workingDaysError}
              </p>
            ) : (
              <p
                id="onboarding-settings-working-days-hint"
                className="mt-1.5 text-xs leading-relaxed text-muted-foreground"
              >
                {t("settings.workingDaysHint")}
              </p>
            )}
            <p className="sr-only" aria-live="polite">
              {t("settings.workingDaysSelected", { count: selectedWorkingDays?.length ?? 0 })}
            </p>
          </fieldset>

          <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
            <Button type="button" variant="ghost" onClick={onBack} disabled={isPending}>
              <ArrowLeft aria-hidden="true" />
              {t("actions.back")}
            </Button>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              {canEdit ? (
                <Button type="button" variant="outline" onClick={onSkip} disabled={isPending}>
                  {t("actions.skip")}
                </Button>
              ) : null}
              {canEdit ? (
                <Button type="submit" disabled={isPending} aria-busy={isPending || undefined}>
                  {isPending ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Save aria-hidden="true" />
                  )}
                  {isPending ? t("actions.saving") : t("actions.saveAndContinue")}
                </Button>
              ) : (
                <Button type="button" onClick={onSkip}>
                  {t("actions.continue")}
                </Button>
              )}
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
