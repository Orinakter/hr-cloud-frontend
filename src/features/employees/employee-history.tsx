"use client";

import { useMemo, useState } from "react";
import { Controller, useForm, type Control } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { History, Loader2, Save } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { createEmployeeHistory } from "@/lib/api/employees";
import { queryKeys } from "@/lib/queries/keys";
import { formatDateOnly, toDateInputValue } from "@/lib/utils/format";
import type { EmploymentHistory, EmploymentHistoryEventType } from "@/types/api";
import {
  HISTORY_EVENT_KEYS,
  HISTORY_EVENT_TYPES,
  isHistoryEventType,
} from "./employee-config";
import { resolveEmployeeError } from "./employee-errors";
import { createHistorySchema, type HistoryFormValues } from "./employee-schemas";
import { formValuesToHistoryInput, toHistoryRecordEntries } from "./employee-utils";

const EVENT_BADGE: Record<
  EmploymentHistoryEventType,
  "default" | "success" | "warning" | "danger" | "info" | "teal" | "muted"
> = {
  HIRED: "success",
  PROMOTED: "default",
  TRANSFERRED: "info",
  DESIGNATION_CHANGE: "info",
  DEPARTMENT_CHANGE: "info",
  MANAGER_CHANGE: "teal",
  SALARY_CHANGE: "warning",
  STATUS_CHANGE: "warning",
  TERMINATED: "danger",
  REHIRED: "success",
  OTHER: "muted",
};

function RecordChanges({ label, entries }: { label: string; entries: ReturnType<typeof toHistoryRecordEntries> }) {
  if (entries.length === 0) {
    return null;
  }
  return (
    <div className="mt-3 rounded-lg border border-border bg-surface-secondary/60 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
        {label}
      </p>
      <dl className="mt-2 grid gap-1.5 sm:grid-cols-2">
        {entries.map((entry) => (
          <div key={entry.key} className="flex min-w-0 gap-1.5 text-xs">
            <dt className="shrink-0 font-medium text-muted-foreground">{entry.key}:</dt>
            <dd className="min-w-0 break-words font-medium text-foreground">{entry.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

interface HistoryTimelineProps {
  items: EmploymentHistory[];
  className?: string;
}

/** Vertical timeline of employment history records. */
export function HistoryTimeline({ items, className }: HistoryTimelineProps) {
  const t = useTranslations("employees");
  const locale = useLocale();

  if (items.length === 0) {
    return null;
  }

  return (
    <ol className={className} aria-label={t("history.timelineLabel")}>
      {items.map((entry, index) => {
        const oldEntries = toHistoryRecordEntries(entry.oldValue);
        const newEntries = toHistoryRecordEntries(entry.newValue);
        const isLast = index === items.length - 1;
        return (
          <li key={entry.id} className="relative flex gap-4 pb-6 last:pb-0">
            {!isLast ? (
              <span
                className="absolute left-[15px] top-8 h-[calc(100%-1.25rem)] w-px bg-border"
                aria-hidden="true"
              />
            ) : null}
            <span
              className="relative z-10 mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-primary shadow-xs"
              aria-hidden="true"
            >
              <History className="size-4" />
            </span>
            <div className="min-w-0 flex-1 rounded-xl border border-border bg-card p-4 shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={EVENT_BADGE[entry.eventType]}>
                      {t(HISTORY_EVENT_KEYS[entry.eventType])}
                    </Badge>
                    <h4 className="text-sm font-semibold text-foreground">{entry.title}</h4>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {t("history.effectiveDate")}:{" "}
                    <span className="font-medium text-foreground">
                      {formatDateOnly(entry.effectiveDate, locale)}
                    </span>
                  </p>
                </div>
                <p className="shrink-0 text-xs text-muted-foreground">
                  {formatDateOnly(entry.createdAt, locale)}
                </p>
              </div>
              {entry.description ? (
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                  {entry.description}
                </p>
              ) : null}
              <RecordChanges label={t("history.oldValue")} entries={oldEntries} />
              <RecordChanges label={t("history.newValue")} entries={newEntries} />
              {entry.createdBy ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  {t("history.recordedBy")}:{" "}
                  <span className="font-medium text-foreground">{entry.createdBy.name}</span>
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

interface EventTypeSelectProps {
  control: Control<HistoryFormValues>;
  id: string;
  label: string;
  error?: string;
}

function EventTypeSelect({ control, id, label, error }: EventTypeSelectProps) {
  const t = useTranslations("employees");
  const describedBy = fieldDescribedBy(id, error);
  return (
    <FormField htmlFor={id} label={label} required error={error}>
      <Controller
        control={control}
        name="eventType"
        render={({ field }) => (
          <Select
            value={field.value}
            onValueChange={(next) => {
              if (isHistoryEventType(next)) {
                field.onChange(next);
              }
            }}
          >
            <SelectTrigger
              id={id}
              aria-label={label}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy}
              onBlur={field.onBlur}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HISTORY_EVENT_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {t(HISTORY_EVENT_KEYS[type])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
    </FormField>
  );
}

interface HistoryFormProps {
  employeeId: string;
  onOpenChange: (open: boolean) => void;
}

function HistoryForm({ employeeId, onOpenChange }: HistoryFormProps) {
  const t = useTranslations("employees");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);

  const schema = useMemo(() => createHistorySchema(t), [t]);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<HistoryFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: {
      eventType: "OTHER",
      title: "",
      effectiveDate: toDateInputValue(),
      description: "",
    },
  });

  const mutation = useMutation({
    mutationFn: (values: HistoryFormValues) =>
      createEmployeeHistory(employeeId, formValuesToHistoryInput(values)),
    onSuccess: async () => {
      setSaveError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.employees.historyAll(employeeId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.employees.detail(employeeId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.employees.all }),
      ]);
      toast.success(t("history.form.created"));
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolveEmployeeError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;

  const onSubmit = handleSubmit((values) => {
    setSaveError(null);
    mutation.mutate(values);
  });

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t("history.form.title")}</SheetTitle>
        <SheetDescription>{t("history.form.description")}</SheetDescription>
      </SheetHeader>
      <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <SheetBody className="min-h-0 space-y-4 overflow-y-auto">
          {saveError ? (
            <Alert tone="danger">
              <AlertTitle>{t("history.form.saveErrorTitle")}</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          ) : null}
          <EventTypeSelect
            control={control}
            id="history-event-type"
            label={t("history.form.eventType")}
            error={errors.eventType?.message}
          />
          <FormField
            htmlFor="history-title"
            label={t("history.form.eventTitle")}
            required
            error={errors.title?.message}
          >
            <Input
              id="history-title"
              autoComplete="off"
              disabled={isPending}
              aria-invalid={errors.title ? true : undefined}
              aria-describedby={fieldDescribedBy("history-title", errors.title?.message)}
              {...register("title")}
            />
          </FormField>
          <FormField
            htmlFor="history-effective-date"
            label={t("history.form.effectiveDate")}
            required
            error={errors.effectiveDate?.message}
          >
            <Input
              id="history-effective-date"
              type="date"
              disabled={isPending}
              aria-invalid={errors.effectiveDate ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "history-effective-date",
                errors.effectiveDate?.message,
              )}
              {...register("effectiveDate")}
            />
          </FormField>
          <FormField
            htmlFor="history-description"
            label={t("history.form.descriptionLabel")}
            error={errors.description?.message}
          >
            <Textarea
              id="history-description"
              rows={4}
              disabled={isPending}
              aria-invalid={errors.description ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "history-description",
                errors.description?.message,
              )}
              {...register("description")}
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
            {isPending ? t("history.form.saving") : t("history.form.submit")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface AddHistorySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
}

export function AddHistorySheet({ open, onOpenChange, employeeId }: AddHistorySheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {open ? <HistoryForm employeeId={employeeId} onOpenChange={onOpenChange} /> : null}
      </SheetContent>
    </Sheet>
  );
}
