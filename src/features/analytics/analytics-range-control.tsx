"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import {
  MAX_ADVANCED_RANGE_DAYS,
  validateAdvancedRange,
  type AdvancedRangeError,
  type DateRange,
} from "@/features/dashboard/dashboard-utils";
import { formatDateOnly } from "@/lib/utils/format";
import {
  ANALYTICS_PRESET_KEYS,
  ANALYTICS_PRESET_LABEL_KEYS,
  ANALYTICS_RANGE_ERROR_KEYS,
  DEFAULT_ANALYTICS_PRESET,
  resolveAnalyticsPreset,
  type AnalyticsPresetKey,
} from "./analytics-config";

interface AnalyticsRangeControlProps {
  appliedRange: DateRange;
  onChange: (range: DateRange) => void;
}

/** Shared reporting range control: presets plus a validated custom date range. */
export function AnalyticsRangeControl({
  appliedRange,
  onChange,
}: AnalyticsRangeControlProps) {
  const t = useTranslations("analytics");
  const locale = useLocale();
  const [activePreset, setActivePreset] = useState<AnalyticsPresetKey | null>(
    DEFAULT_ANALYTICS_PRESET,
  );
  const [draftFrom, setDraftFrom] = useState(appliedRange.from);
  const [draftTo, setDraftTo] = useState(appliedRange.to);
  const [rangeError, setRangeError] = useState<AdvancedRangeError | null>(null);

  function applyPreset(preset: AnalyticsPresetKey) {
    const nextRange = resolveAnalyticsPreset(preset);
    setActivePreset(preset);
    setDraftFrom(nextRange.from);
    setDraftTo(nextRange.to);
    setRangeError(null);
    onChange(nextRange);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = validateAdvancedRange(draftFrom, draftTo);
    setRangeError(error);
    if (error) {
      return;
    }
    setActivePreset(null);
    onChange({ from: draftFrom, to: draftTo });
  }

  const errorId = "analytics-range-error";
  const fromError = rangeError !== null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("range.title")}</CardTitle>
        <CardDescription className="mt-1">
          {t("range.description", { days: MAX_ADVANCED_RANGE_DAYS })}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <div
            role="group"
            aria-label={t("range.presetsLabel")}
            className="flex flex-wrap gap-2"
          >
            {ANALYTICS_PRESET_KEYS.map((preset) => {
              const active = activePreset === preset;
              return (
                <Button
                  key={preset}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  aria-pressed={active}
                  onClick={() => applyPreset(preset)}
                >
                  {t(ANALYTICS_PRESET_LABEL_KEYS[preset])}
                </Button>
              );
            })}
          </div>
          <p aria-live="polite" className="text-xs text-muted-foreground">
            {t("range.applied", {
              from: formatDateOnly(appliedRange.from, locale),
              to: formatDateOnly(appliedRange.to, locale),
            })}
          </p>
        </div>

        <div className="border-t border-border pt-4">
          <p className="mb-3 text-sm font-medium text-foreground">
            {t("range.customLabel")}
          </p>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor="analytics-range-from">{t("range.fromLabel")}</Label>
                <Input
                  id="analytics-range-from"
                  name="from"
                  type="date"
                  value={draftFrom}
                  onChange={(event) => {
                    setDraftFrom(event.target.value);
                    setRangeError(null);
                  }}
                  aria-invalid={fromError}
                  aria-describedby={fromError ? errorId : undefined}
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor="analytics-range-to">{t("range.toLabel")}</Label>
                <Input
                  id="analytics-range-to"
                  name="to"
                  type="date"
                  value={draftTo}
                  onChange={(event) => {
                    setDraftTo(event.target.value);
                    setRangeError(null);
                  }}
                  aria-invalid={fromError}
                  aria-describedby={fromError ? errorId : undefined}
                />
              </div>
              <Button type="submit" className="sm:min-w-28">
                {t("range.apply")}
              </Button>
            </div>
            {rangeError ? (
              <Alert tone="danger" id={errorId}>
                <AlertDescription>
                  {t(ANALYTICS_RANGE_ERROR_KEYS[rangeError], {
                    days: MAX_ADVANCED_RANGE_DAYS,
                  })}
                </AlertDescription>
              </Alert>
            ) : null}
          </form>
        </div>
      </CardContent>
    </Card>
  );
}
