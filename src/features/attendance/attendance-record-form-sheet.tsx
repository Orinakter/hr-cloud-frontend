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
import { Input, Textarea } from "@/components/ui/input";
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
import {
  markAttendance,
  updateAttendanceRecord,
} from "@/lib/api/attendance";
import { queryKeys } from "@/lib/queries/keys";
import { formatDateOnly } from "@/lib/utils/format";
import type { AttendanceRecord, Employee, Shift } from "@/types/api";
import {
  attendanceFormValuesToMarkInput,
  attendanceFormValuesToUpdateInput,
  attendanceRecordToFormValues,
} from "./attendance-admin-utils";
import {
  ATTENDANCE_STATUS_KEYS,
  ATTENDANCE_STATUS_VALUES,
  isAttendanceNonWorkingStatus,
  isAttendanceStatus,
} from "./attendance-config";
import { resolveAttendanceError } from "./attendance-errors";
import {
  createAttendanceRecordFormSchema,
  type AttendanceRecordFormValues,
} from "./attendance-schemas";

const NO_SHIFT_VALUE = "__none__";

interface AttendanceRecordFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record?: AttendanceRecord | null;
  employees: readonly Employee[];
  shifts: readonly Shift[];
  employeesLoading?: boolean;
  employeesError?: boolean;
  shiftsLoading?: boolean;
  shiftsError?: boolean;
  canLoadShifts: boolean;
  onSaved?: (record: AttendanceRecord) => void;
}

interface AttendanceRecordFormProps {
  record?: AttendanceRecord | null;
  employees: readonly Employee[];
  shifts: readonly Shift[];
  employeesLoading: boolean;
  employeesError: boolean;
  shiftsLoading: boolean;
  shiftsError: boolean;
  canLoadShifts: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: (record: AttendanceRecord) => void;
}

function AttendanceRecordForm({
  record,
  employees,
  shifts,
  employeesLoading,
  employeesError,
  shiftsLoading,
  shiftsError,
  canLoadShifts,
  onOpenChange,
  onSaved,
}: AttendanceRecordFormProps) {
  const t = useTranslations("attendance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);
  const isEdit = Boolean(record);
  const schema = useMemo(() => createAttendanceRecordFormSchema(t), [t]);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<AttendanceRecordFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: attendanceRecordToFormValues(record),
  });

  const status = useWatch({ control, name: "status" });
  const isNonWorking = isAttendanceNonWorkingStatus(status);

  const mutation = useMutation({
    mutationFn: (values: AttendanceRecordFormValues) =>
      record
        ? updateAttendanceRecord(record.id, attendanceFormValuesToUpdateInput(values))
        : markAttendance(attendanceFormValuesToMarkInput(values)),
    onSuccess: async (saved) => {
      setSaveError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.attendance.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.attendanceAll }),
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard }),
      ]);
      toast.success(isEdit ? t("form.updated") : t("form.created"));
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolveAttendanceError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const onSubmit = handleSubmit((values) => {
    setSaveError(null);
    mutation.mutate(values);
  });

  const currentShift = record?.shift ?? null;
  const shiftOptions = useMemo(() => {
    const options = shifts.map((shift) => ({
      value: shift.id,
      label: shift.name,
    }));
    if (currentShift && !options.some((option) => option.value === currentShift.id)) {
      options.push({ value: currentShift.id, label: currentShift.name });
    }
    return options;
  }, [shifts, currentShift]);

  const employeeHint = employeesLoading
    ? t("form.employeesLoading")
    : employeesError
      ? t("directory.optionsError")
      : employees.length === 0
        ? t("form.employeesEmpty")
        : undefined;

  const shiftHint = !canLoadShifts
    ? t("form.shiftUnavailable")
    : shiftsLoading
      ? t("form.shiftsLoading")
      : shiftsError
        ? t("directory.optionsError")
        : shiftOptions.length === 0
          ? t("form.shiftsEmpty")
          : t("form.shiftHint");

  const employeeError = errors.employeeId?.message;
  const dateError = errors.date?.message;
  const statusError = errors.status?.message;
  const shiftError = errors.shiftId?.message;
  const checkInError = errors.checkInTime?.message;
  const checkOutError = errors.checkOutTime?.message;
  const notesError = errors.notes?.message;

  return (
    <>
      <SheetHeader>
        <SheetTitle>
          {isEdit ? t("form.editTitle") : t("form.createTitle")}
        </SheetTitle>
        <SheetDescription>
          {isEdit && record
            ? t("form.editDescription", {
                name: record.employee.fullName,
                date: formatDateOnly(record.date, locale),
              })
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

          {isEdit && record ? (
            <div className="rounded-lg border border-border bg-surface-secondary/40 p-3">
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">
                    {t("form.employeeLabel")}
                  </dt>
                  <dd className="truncate font-medium text-foreground">
                    {record.employee.fullName}{" "}
                    <span className="text-xs text-muted-foreground tabular-nums">
                      ({record.employee.employeeCode})
                    </span>
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{t("form.dateLabel")}</dt>
                  <dd className="font-medium tabular-nums text-foreground">
                    {formatDateOnly(record.date, locale)}
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="attendance-employee"
                label={t("form.employeeLabel")}
                required
                error={employeeError}
                hint={employeeHint}
              >
                <Controller
                  control={control}
                  name="employeeId"
                  render={({ field }) => (
                    <Select
                      value={field.value === "" ? undefined : field.value}
                      onValueChange={field.onChange}
                      disabled={isPending || employeesLoading}
                    >
                      <SelectTrigger
                        id="attendance-employee"
                        aria-label={t("form.employeeLabel")}
                        aria-invalid={employeeError ? true : undefined}
                        aria-describedby={fieldDescribedBy(
                          "attendance-employee",
                          employeeError,
                          employeeHint,
                        )}
                        onBlur={field.onBlur}
                      >
                        <SelectValue placeholder={t("form.employeePlaceholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        {employees.map((employee) => (
                          <SelectItem key={employee.id} value={employee.id}>
                            {`${employee.fullName} (${employee.employeeCode})`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </FormField>

              <FormField
                htmlFor="attendance-date"
                label={t("form.dateLabel")}
                required
                error={dateError}
              >
                <Input
                  id="attendance-date"
                  type="date"
                  disabled={isPending}
                  aria-invalid={dateError ? true : undefined}
                  aria-describedby={fieldDescribedBy("attendance-date", dateError)}
                  {...register("date")}
                />
              </FormField>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              htmlFor="attendance-status"
              label={t("form.statusLabel")}
              required
              error={statusError}
            >
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      if (!isAttendanceStatus(value)) {
                        return;
                      }
                      field.onChange(value);
                      if (isAttendanceNonWorkingStatus(value)) {
                        setValue("checkInTime", "");
                        setValue("checkOutTime", "");
                        clearErrors(["checkInTime", "checkOutTime"]);
                      }
                    }}
                    disabled={isPending}
                  >
                    <SelectTrigger
                      id="attendance-status"
                      aria-label={t("form.statusLabel")}
                      aria-invalid={statusError ? true : undefined}
                      aria-describedby={fieldDescribedBy("attendance-status", statusError)}
                      onBlur={field.onBlur}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ATTENDANCE_STATUS_VALUES.map((value) => (
                        <SelectItem key={value} value={value}>
                          {t(ATTENDANCE_STATUS_KEYS[value])}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>

            <FormField
              htmlFor="attendance-shift"
              label={t("form.shiftLabel")}
              error={shiftError}
              hint={shiftHint}
            >
              <Controller
                control={control}
                name="shiftId"
                render={({ field }) => (
                  <Select
                    value={field.value === "" ? NO_SHIFT_VALUE : field.value}
                    onValueChange={(value) => {
                      field.onChange(value === NO_SHIFT_VALUE ? "" : value);
                    }}
                    disabled={isPending || !canLoadShifts || shiftsLoading}
                  >
                    <SelectTrigger
                      id="attendance-shift"
                      aria-label={t("form.shiftLabel")}
                      aria-invalid={shiftError ? true : undefined}
                      aria-describedby={fieldDescribedBy(
                        "attendance-shift",
                        shiftError,
                        shiftHint,
                      )}
                      onBlur={field.onBlur}
                    >
                      <SelectValue placeholder={t("form.shiftPlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_SHIFT_VALUE}>
                        {t("form.noShiftOption")}
                      </SelectItem>
                      {shiftOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
          </div>

          {isNonWorking ? (
            <Alert tone="neutral">
              <AlertDescription>{t("form.nonWorkingHint")}</AlertDescription>
            </Alert>
          ) : (
            <div className="space-y-2">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  htmlFor="attendance-check-in"
                  label={t("form.checkInLabel")}
                  error={checkInError}
                >
                  <Input
                    id="attendance-check-in"
                    type="time"
                    disabled={isPending}
                    aria-invalid={checkInError ? true : undefined}
                    aria-describedby={fieldDescribedBy(
                      "attendance-check-in",
                      checkInError,
                    )}
                    {...register("checkInTime")}
                  />
                </FormField>

                <FormField
                  htmlFor="attendance-check-out"
                  label={t("form.checkOutLabel")}
                  error={checkOutError}
                >
                  <Input
                    id="attendance-check-out"
                    type="time"
                    disabled={isPending}
                    aria-invalid={checkOutError ? true : undefined}
                    aria-describedby={fieldDescribedBy(
                      "attendance-check-out",
                      checkOutError,
                    )}
                    {...register("checkOutTime")}
                  />
                </FormField>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {t("form.timeHint")}
              </p>
            </div>
          )}

          <FormField
            htmlFor="attendance-notes"
            label={t("form.notesLabel")}
            error={notesError}
          >
            <Textarea
              id="attendance-notes"
              rows={4}
              placeholder={t("form.notesPlaceholder")}
              disabled={isPending}
              aria-invalid={notesError ? true : undefined}
              aria-describedby={fieldDescribedBy("attendance-notes", notesError)}
              {...register("notes")}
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

export function AttendanceRecordFormSheet({
  open,
  onOpenChange,
  record,
  employees,
  shifts,
  employeesLoading = false,
  employeesError = false,
  shiftsLoading = false,
  shiftsError = false,
  canLoadShifts,
  onSaved,
}: AttendanceRecordFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {open ? (
          <AttendanceRecordForm
            key={record?.id ?? "create"}
            record={record}
            employees={employees}
            shifts={shifts}
            employeesLoading={employeesLoading}
            employeesError={employeesError}
            shiftsLoading={shiftsLoading}
            shiftsError={shiftsError}
            canLoadShifts={canLoadShifts}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
