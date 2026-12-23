"use client";

import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { getEmployees } from "@/lib/api/employees";
import { getLeaveTypes, upsertLeaveBalance } from "@/lib/api/leave";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatNumber } from "@/lib/utils/format";
import type { LeaveBalance, UpsertLeaveBalanceInput } from "@/types/api";
import { getLeaveBalanceYears } from "../leave-config";
import { resolveLeaveBalanceError } from "./leave-balances-errors";
import {
  LEAVE_BALANCE_ALLOCATED_DAYS_MAX,
  LEAVE_BALANCE_ALLOCATED_DAYS_MIN,
} from "./leave-balances-config";
import {
  createLeaveBalanceSchema,
  type LeaveBalanceFormValues,
} from "./leave-balances-schemas";
import { LEAVE_EMPLOYEE_OPTIONS_QUERY, LEAVE_TYPE_OPTIONS_QUERY } from "../leave-utils";
import {
  getLeaveBalanceInvalidationKeys,
  leaveBalanceFormValuesToInput,
  leaveBalanceToFormValues,
} from "./leave-balances-utils";

interface LeaveBalanceFormProps {
  balance?: LeaveBalance | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}

function LeaveBalanceForm({ balance, onOpenChange, onSaved }: LeaveBalanceFormProps) {
  const t = useTranslations("leaveBalances");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const [saveError, setSaveError] = useState<string | null>(null);

  const isEdit = Boolean(balance);
  const canReadEmployees = can(PERMISSIONS.EMPLOYEE_READ);
  const canReadLeaveTypes = can(PERMISSIONS.LEAVE_TYPE_READ);

  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list(LEAVE_EMPLOYEE_OPTIONS_QUERY),
    queryFn: () => getEmployees({ ...LEAVE_EMPLOYEE_OPTIONS_QUERY }),
    enabled: canReadEmployees && !isEdit,
    retry: false,
    staleTime: 60_000,
  });

  const leaveTypesQuery = useQuery({
    queryKey: queryKeys.leave.types(LEAVE_TYPE_OPTIONS_QUERY),
    queryFn: () => getLeaveTypes({ ...LEAVE_TYPE_OPTIONS_QUERY }),
    enabled: canReadLeaveTypes && !isEdit,
    retry: false,
    staleTime: 60_000,
  });

  const yearOptions = useMemo(() => {
    const years = getLeaveBalanceYears();
    if (balance && !years.includes(balance.year)) {
      return [balance.year, ...years].sort((a, b) => b - a);
    }
    return years;
  }, [balance]);

  const employees = useMemo(() => {
    if (isEdit && balance) {
      return [balance.employee];
    }
    return employeesQuery.data?.data ?? [];
  }, [balance, employeesQuery.data?.data, isEdit]);

  const leaveTypes = useMemo(() => {
    if (isEdit && balance) {
      return [balance.leaveType];
    }
    return leaveTypesQuery.data?.data ?? [];
  }, [balance, isEdit, leaveTypesQuery.data?.data]);

  const schema = useMemo(() => createLeaveBalanceSchema(t), [t]);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<LeaveBalanceFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: leaveBalanceToFormValues(balance),
  });

  const mutation = useMutation({
    mutationFn: (input: UpsertLeaveBalanceInput) => upsertLeaveBalance(input),
    onSuccess: async () => {
      setSaveError(null);
      await Promise.all(
        getLeaveBalanceInvalidationKeys().map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      toast.success(isEdit ? t("form.updated") : t("form.created"));
      onSaved?.();
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolveLeaveBalanceError(error, t, locale));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const onSubmit = handleSubmit((values) => {
    setSaveError(null);
    mutation.mutate(leaveBalanceFormValuesToInput(values));
  });

  const employeeError = errors.employeeId?.message;
  const leaveTypeError = errors.leaveTypeId?.message;
  const yearError = errors.year?.message;
  const allocatedDaysError = errors.allocatedDays?.message;
  const allocatedDaysHint = t("form.allocatedDaysHint", {
    max: LEAVE_BALANCE_ALLOCATED_DAYS_MAX,
  });
  const usedDaysNote = balance
    ? t("form.usedDaysNote", { days: formatNumber(balance.usedDays, locale) })
    : undefined;

  return (
    <>
      <SheetHeader>
        <SheetTitle>{isEdit ? t("form.editTitle") : t("form.createTitle")}</SheetTitle>
        <SheetDescription>
          {isEdit && balance
            ? t("form.editDescription", {
                name: balance.employee.fullName,
                type: balance.leaveType.name,
                year: formatNumber(balance.year, locale, { useGrouping: false }),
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

          {isEdit ? (
            <Alert tone="neutral">
              <AlertDescription>{t("form.editLockedNotice")}</AlertDescription>
            </Alert>
          ) : null}

          {!isEdit && !canReadEmployees ? (
            <Alert tone="warning">
              <AlertDescription>{t("errors.codes.FORBIDDEN")}</AlertDescription>
            </Alert>
          ) : null}

          {!isEdit && !canReadLeaveTypes ? (
            <Alert tone="warning">
              <AlertDescription>{t("errors.codes.FORBIDDEN")}</AlertDescription>
            </Alert>
          ) : null}

          {!isEdit && employeesQuery.isError ? (
            <Alert tone="warning">
              <AlertDescription>
                {resolveLeaveBalanceError(employeesQuery.error, t, locale)}
              </AlertDescription>
            </Alert>
          ) : null}

          {!isEdit && leaveTypesQuery.isError ? (
            <Alert tone="warning">
              <AlertDescription>
                {resolveLeaveBalanceError(leaveTypesQuery.error, t, locale)}
              </AlertDescription>
            </Alert>
          ) : null}

          <FormField
            htmlFor="leave-balance-employee"
            label={t("form.employeeLabel")}
            required={!isEdit}
            error={employeeError}
          >
            <Controller
              control={control}
              name="employeeId"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isEdit || isPending || !canReadEmployees || employeesQuery.isLoading}
                >
                  <SelectTrigger
                    id="leave-balance-employee"
                    aria-label={t("form.employeeLabel")}
                    aria-invalid={employeeError ? true : undefined}
                    aria-describedby={fieldDescribedBy(
                      "leave-balance-employee",
                      employeeError,
                    )}
                  >
                    <SelectValue placeholder={t("form.employeePlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((employee) => (
                      <SelectItem key={employee.id} value={employee.id}>
                        {t("form.employeeOption", {
                          name: employee.fullName,
                          code: employee.employeeCode,
                        })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>

          <FormField
            htmlFor="leave-balance-leave-type"
            label={t("form.leaveTypeLabel")}
            required={!isEdit}
            error={leaveTypeError}
          >
            <Controller
              control={control}
              name="leaveTypeId"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={
                    isEdit || isPending || !canReadLeaveTypes || leaveTypesQuery.isLoading
                  }
                >
                  <SelectTrigger
                    id="leave-balance-leave-type"
                    aria-label={t("form.leaveTypeLabel")}
                    aria-invalid={leaveTypeError ? true : undefined}
                    aria-describedby={fieldDescribedBy(
                      "leave-balance-leave-type",
                      leaveTypeError,
                    )}
                  >
                    <SelectValue placeholder={t("form.leaveTypePlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {leaveTypes.map((leaveType) => (
                      <SelectItem key={leaveType.id} value={leaveType.id}>
                        {t("form.leaveTypeOption", {
                          name: leaveType.name,
                          code: leaveType.code,
                        })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>

          <FormField
            htmlFor="leave-balance-year"
            label={t("form.yearLabel")}
            required={!isEdit}
            error={yearError}
          >
            <Controller
              control={control}
              name="year"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isEdit || isPending}
                >
                  <SelectTrigger
                    id="leave-balance-year"
                    aria-label={t("form.yearLabel")}
                    aria-invalid={yearError ? true : undefined}
                    aria-describedby={fieldDescribedBy("leave-balance-year", yearError)}
                  >
                    <SelectValue placeholder={t("form.yearPlaceholder")} />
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

          <FormField
            htmlFor="leave-balance-allocated-days"
            label={t("form.allocatedDaysLabel")}
            required
            error={allocatedDaysError}
            hint={allocatedDaysHint}
          >
            <Input
              id="leave-balance-allocated-days"
              type="number"
              min={LEAVE_BALANCE_ALLOCATED_DAYS_MIN}
              max={LEAVE_BALANCE_ALLOCATED_DAYS_MAX}
              step={0.01}
              inputMode="decimal"
              placeholder={t("form.allocatedDaysPlaceholder")}
              disabled={isPending}
              aria-invalid={allocatedDaysError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "leave-balance-allocated-days",
                allocatedDaysError,
                allocatedDaysHint,
              )}
              {...register("allocatedDays")}
            />
          </FormField>

          {usedDaysNote ? (
            <Alert tone="neutral">
              <AlertDescription>{usedDaysNote}</AlertDescription>
            </Alert>
          ) : null}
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

interface LeaveBalanceFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  balance?: LeaveBalance | null;
  onSaved?: () => void;
}

export function LeaveBalanceFormSheet({
  open,
  onOpenChange,
  balance,
  onSaved,
}: LeaveBalanceFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {open ? (
          <LeaveBalanceForm
            balance={balance}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
