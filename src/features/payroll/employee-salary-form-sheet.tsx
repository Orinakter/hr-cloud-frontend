"use client";

import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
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
import { Switch } from "@/components/ui/switch";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { getEmployees } from "@/lib/api/employees";
import { upsertEmployeeSalary } from "@/lib/api/payroll";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatNumber } from "@/lib/utils/format";
import type { EmployeeSalary } from "@/types/api";
import { EMPLOYEE_SALARY_MAX_CENTS, normalizeCurrency } from "./payroll-config";
import { resolvePayrollError } from "./payroll-errors";
import {
  createEmployeeSalarySchema,
  type EmployeeSalaryFormValues,
} from "./payroll-schemas";
import {
  PAYROLL_EMPLOYEE_OPTIONS_QUERY,
  defaultEmployeeSalaryFormValues,
  employeeSalaryFormValuesToInput,
  employeeSalaryToFormValues,
  getEmployeeSalaryInvalidationKeys,
} from "./payroll-utils";

interface EmployeeSalaryFormProps {
  salary?: EmployeeSalary | null;
  defaultCurrency: string;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}

function EmployeeSalaryForm({
  salary,
  defaultCurrency,
  onOpenChange,
  onSaved,
}: EmployeeSalaryFormProps) {
  const t = useTranslations("payroll");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const [saveError, setSaveError] = useState<string | null>(null);

  const isEdit = Boolean(salary);
  const canReadEmployees = can(PERMISSIONS.EMPLOYEE_READ);

  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list(PAYROLL_EMPLOYEE_OPTIONS_QUERY),
    queryFn: () => getEmployees({ ...PAYROLL_EMPLOYEE_OPTIONS_QUERY }),
    enabled: canReadEmployees && !isEdit,
    retry: false,
    staleTime: 60_000,
  });

  const employeeOptions = useMemo(() => {
    if (isEdit && salary) {
      return [
        {
          id: salary.employee.id,
          name: salary.employee.fullName,
          code: salary.employee.employeeCode,
        },
      ];
    }
    return (employeesQuery.data?.data ?? []).map((employee) => ({
      id: employee.id,
      name: employee.fullName,
      code: employee.employeeCode,
    }));
  }, [employeesQuery.data?.data, isEdit, salary]);

  const schema = useMemo(() => createEmployeeSalarySchema(t), [t]);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<EmployeeSalaryFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: salary
      ? employeeSalaryToFormValues(salary)
      : defaultEmployeeSalaryFormValues(defaultCurrency),
  });

  const isActive = useWatch({ control, name: "isActive" });

  const mutation = useMutation({
    mutationFn: (values: EmployeeSalaryFormValues) => {
      const employeeId = salary?.employeeId ?? values.employeeId.trim();
      return upsertEmployeeSalary(employeeId, employeeSalaryFormValuesToInput(values));
    },
    onSuccess: async () => {
      setSaveError(null);
      await Promise.all(
        getEmployeeSalaryInvalidationKeys().map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      toast.success(t("salaryForm.saved"));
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

  const employeeError = errors.employeeId?.message;
  const baseSalaryError = errors.baseSalary?.message;
  const currencyError = errors.currency?.message;
  const effectiveFromError = errors.effectiveFrom?.message;

  const baseSalaryHint = t("salaryForm.baseSalaryHint", {
    max: formatNumber(EMPLOYEE_SALARY_MAX_CENTS / 100, locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }),
  });
  const currencyHint = t("salaryForm.currencyHint");
  const effectiveFromHint = t("salaryForm.effectiveFromHint");

  return (
    <>
      <SheetHeader>
        <SheetTitle>
          {isEdit ? t("salaryForm.editTitle") : t("salaryForm.createTitle")}
        </SheetTitle>
        <SheetDescription>
          {isEdit && salary
            ? t("salaryForm.editDescription", { name: salary.employee.fullName })
            : t("salaryForm.createDescription")}
        </SheetDescription>
      </SheetHeader>
      <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          {saveError ? (
            <Alert tone="danger">
              <AlertTitle>{t("salaryForm.saveErrorTitle")}</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          ) : null}

          {isEdit ? (
            <Alert tone="neutral">
              <AlertDescription>{t("salaryForm.editLockedNotice")}</AlertDescription>
            </Alert>
          ) : null}

          {!isEdit && !canReadEmployees ? (
            <Alert tone="warning">
              <AlertDescription>{t("errors.codes.FORBIDDEN")}</AlertDescription>
            </Alert>
          ) : null}

          {!isEdit && canReadEmployees && employeesQuery.isError ? (
            <Alert tone="warning">
              <AlertDescription>
                {resolvePayrollError(employeesQuery.error, t)}
              </AlertDescription>
            </Alert>
          ) : null}

          <FormField
            htmlFor="employee-salary-employee"
            label={t("salaryForm.employeeLabel")}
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
                  disabled={
                    isEdit || isPending || !canReadEmployees || employeesQuery.isLoading
                  }
                >
                  <SelectTrigger
                    id="employee-salary-employee"
                    aria-label={t("salaryForm.employeeLabel")}
                    aria-invalid={employeeError ? true : undefined}
                    aria-describedby={fieldDescribedBy("employee-salary-employee", employeeError)}
                  >
                    <SelectValue placeholder={t("salaryForm.employeePlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {employeeOptions.map((employee) => (
                      <SelectItem key={employee.id} value={employee.id}>
                        {t("salaryForm.employeeOption", {
                          name: employee.name,
                          code: employee.code,
                        })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>

          <FormField
            htmlFor="employee-salary-base"
            label={t("salaryForm.baseSalaryLabel")}
            required
            error={baseSalaryError}
            hint={baseSalaryHint}
          >
            <Input
              id="employee-salary-base"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder={t("salaryForm.baseSalaryPlaceholder")}
              disabled={isPending}
              aria-invalid={baseSalaryError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "employee-salary-base",
                baseSalaryError,
                baseSalaryHint,
              )}
              {...register("baseSalary")}
            />
          </FormField>

          <FormField
            htmlFor="employee-salary-currency"
            label={t("salaryForm.currencyLabel")}
            required
            error={currencyError}
            hint={currencyHint}
          >
            <Input
              id="employee-salary-currency"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={3}
              className="uppercase"
              placeholder={t("salaryForm.currencyPlaceholder")}
              disabled={isPending}
              aria-invalid={currencyError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "employee-salary-currency",
                currencyError,
                currencyHint,
              )}
              {...register("currency")}
            />
          </FormField>

          <FormField
            htmlFor="employee-salary-effective-from"
            label={t("salaryForm.effectiveFromLabel")}
            required
            error={effectiveFromError}
            hint={effectiveFromHint}
          >
            <Input
              id="employee-salary-effective-from"
              type="date"
              disabled={isPending}
              aria-invalid={effectiveFromError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "employee-salary-effective-from",
                effectiveFromError,
                effectiveFromHint,
              )}
              {...register("effectiveFrom")}
            />
          </FormField>

          <FormField
            htmlFor="employee-salary-active"
            label={t("salaryForm.activeLabel")}
            hint={t("salaryForm.activeHint")}
          >
            <div className="flex items-center gap-3">
              <Controller
                control={control}
                name="isActive"
                render={({ field }) => (
                  <Switch
                    id="employee-salary-active"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isPending}
                    aria-describedby={fieldDescribedBy(
                      "employee-salary-active",
                      undefined,
                      t("salaryForm.activeHint"),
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
              ? t("salaryForm.saving")
              : isEdit
                ? t("salaryForm.submitEdit")
                : t("salaryForm.submitCreate")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface EmployeeSalaryFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  salary?: EmployeeSalary | null;
  defaultCurrency?: string;
  onSaved?: () => void;
}

export function EmployeeSalaryFormSheet({
  open,
  onOpenChange,
  salary,
  defaultCurrency = "USD",
  onSaved,
}: EmployeeSalaryFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {open ? (
          <EmployeeSalaryForm
            salary={salary}
            defaultCurrency={normalizeCurrency(defaultCurrency)}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
