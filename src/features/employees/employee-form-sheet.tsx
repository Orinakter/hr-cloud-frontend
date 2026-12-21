"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Controller, useForm, type Control } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { getDepartments, getDesignations } from "@/lib/api/departments";
import { createEmployee, getEmployees, updateEmployee } from "@/lib/api/employees";
import { getShifts } from "@/lib/api/shifts-holidays";
import { getUsers } from "@/lib/api/users";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import type { Employee, FeatureKey } from "@/types/api";
import {
  DEPARTMENT_OPTIONS_QUERY,
  DESIGNATION_OPTIONS_QUERY,
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_STATUS_KEYS,
  EMPLOYMENT_TYPES,
  EMPLOYMENT_TYPE_KEYS,
  GENDERS,
  GENDER_KEYS,
  MANAGER_OPTIONS_QUERY,
  SHIFT_OPTIONS_QUERY,
  USER_OPTIONS_QUERY,
} from "./employee-config";
import { resolveEmployeeError } from "./employee-errors";
import { createEmployeeSchema, type EmployeeFormValues } from "./employee-schemas";
import {
  employeeToFormValues,
  formValuesToCreateInput,
  formValuesToUpdateInput,
} from "./employee-utils";

const UNSET_VALUE = "__unset__";

interface SelectOption {
  value: string;
  label: string;
}

interface SelectFieldProps {
  control: Control<EmployeeFormValues>;
  name:
    | "gender"
    | "employmentStatus"
    | "employmentType"
    | "departmentId"
    | "designationId"
    | "managerId"
    | "shiftId"
    | "userId";
  id: string;
  label: string;
  error?: string;
  hint?: string;
  options: readonly SelectOption[];
  emptyOptionLabel?: string;
  disabled?: boolean;
  required?: boolean;
}

function SelectField({
  control,
  name,
  id,
  label,
  error,
  hint,
  options,
  emptyOptionLabel,
  disabled,
  required,
}: SelectFieldProps) {
  const describedBy = fieldDescribedBy(id, error, hint);
  return (
    <FormField htmlFor={id} label={label} required={required} error={error} hint={hint}>
      <Controller
        control={control}
        name={name}
        render={({ field }) => {
          const value = field.value === "" && emptyOptionLabel ? UNSET_VALUE : field.value;
          return (
            <Select
              value={value}
              onValueChange={(next) => {
                field.onChange(next === UNSET_VALUE ? "" : next);
              }}
              disabled={disabled}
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
                {emptyOptionLabel ? (
                  <SelectItem value={UNSET_VALUE}>{emptyOptionLabel}</SelectItem>
                ) : null}
                {options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          );
        }}
      />
    </FormField>
  );
}

function FormSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 border-t border-border pt-5 first:border-t-0 first:pt-0">
      <h3 className="font-display text-sm font-semibold uppercase tracking-[0.06em] text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

function withCurrentOption(
  options: readonly SelectOption[],
  current: { id: string; label: string } | null | undefined,
): SelectOption[] {
  if (!current || options.some((option) => option.value === current.id)) {
    return [...options];
  }
  return [...options, { value: current.id, label: current.label }];
}

interface EmployeeFormProps {
  employee?: Employee | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (employee: Employee) => void;
}

function EmployeeForm({ employee, onOpenChange, onSaved }: EmployeeFormProps) {
  const t = useTranslations("employees");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const { overview, hasFeature } = useSubscription();
  const [saveError, setSaveError] = useState<string | null>(null);

  const isEdit = Boolean(employee);
  const defaultValues = useMemo(() => employeeToFormValues(employee), [employee]);
  const schema = useMemo(() => createEmployeeSchema(t), [t]);

  const featureAllowed = (feature: FeatureKey) => !overview || hasFeature(feature);
  const canLoadDepartments = can(PERMISSIONS.DEPARTMENT_READ) && featureAllowed("core_hr");
  const canLoadDesignations = can(PERMISSIONS.DESIGNATION_READ) && featureAllowed("core_hr");
  const canLoadManagers = can(PERMISSIONS.EMPLOYEE_READ) && featureAllowed("core_hr");
  const canLoadShifts = can(PERMISSIONS.SHIFT_READ) && featureAllowed("attendance");
  const canLoadUsers = can(PERMISSIONS.USER_READ);

  const departmentsQuery = useQuery({
    queryKey: queryKeys.departments.list(DEPARTMENT_OPTIONS_QUERY),
    queryFn: () => getDepartments({ ...DEPARTMENT_OPTIONS_QUERY }),
    enabled: canLoadDepartments,
    retry: false,
    staleTime: 60_000,
  });
  const designationsQuery = useQuery({
    queryKey: queryKeys.designations.list(DESIGNATION_OPTIONS_QUERY),
    queryFn: () => getDesignations({ ...DESIGNATION_OPTIONS_QUERY }),
    enabled: canLoadDesignations,
    retry: false,
    staleTime: 60_000,
  });
  const shiftsQuery = useQuery({
    queryKey: queryKeys.shifts.list(SHIFT_OPTIONS_QUERY),
    queryFn: () => getShifts({ ...SHIFT_OPTIONS_QUERY }),
    enabled: canLoadShifts,
    retry: false,
    staleTime: 60_000,
  });
  const usersQuery = useQuery({
    queryKey: queryKeys.users.list(USER_OPTIONS_QUERY),
    queryFn: () => getUsers({ ...USER_OPTIONS_QUERY }),
    enabled: canLoadUsers,
    retry: false,
    staleTime: 60_000,
  });
  const managersQuery = useQuery({
    queryKey: queryKeys.employees.list(MANAGER_OPTIONS_QUERY),
    queryFn: () => getEmployees({ ...MANAGER_OPTIONS_QUERY }),
    enabled: canLoadManagers,
    retry: false,
    staleTime: 60_000,
  });

  const lookupError =
    (canLoadDepartments && departmentsQuery.isError) ||
    (canLoadDesignations && designationsQuery.isError) ||
    (canLoadShifts && shiftsQuery.isError) ||
    (canLoadUsers && usersQuery.isError) ||
    (canLoadManagers && managersQuery.isError);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<EmployeeFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues,
  });

  const mutation = useMutation({
    mutationFn: (values: EmployeeFormValues) =>
      employee
        ? updateEmployee(employee.id, formValuesToUpdateInput(values, employee))
        : createEmployee(formValuesToCreateInput(values)),
    onSuccess: async (saved) => {
      setSaveError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.employees.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.departments.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.subscription }),
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard }),
      ]);
      toast.success(isEdit ? t("form.updated") : t("form.created"));
      onSaved?.(saved);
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

  const departmentOptions = withCurrentOption(
    (departmentsQuery.data?.data ?? []).map((department) => ({
      value: department.id,
      label: department.name,
    })),
    employee?.department
      ? { id: employee.department.id, label: employee.department.name }
      : null,
  );
  const designationOptions = withCurrentOption(
    (designationsQuery.data?.data ?? []).map((designation) => ({
      value: designation.id,
      label: designation.title,
    })),
    employee?.designation
      ? { id: employee.designation.id, label: employee.designation.title }
      : null,
  );
  const shiftOptions = withCurrentOption(
    (shiftsQuery.data?.data ?? []).map((shift) => ({
      value: shift.id,
      label: shift.name,
    })),
    employee?.shift ? { id: employee.shift.id, label: employee.shift.name } : null,
  );
  const userOptions = withCurrentOption(
    (usersQuery.data?.data ?? []).map((user) => ({
      value: user.id,
      label: `${user.name} (${user.email})`,
    })),
    employee?.user
      ? { id: employee.user.id, label: `${employee.user.email}` }
      : null,
  );
  const managerOptions = withCurrentOption(
    (managersQuery.data?.data ?? [])
      .filter((candidate) => candidate.id !== employee?.id)
      .map((candidate) => ({
        value: candidate.id,
        label: `${candidate.firstName} ${candidate.lastName} (${candidate.employeeCode})`,
      })),
    employee?.manager
      ? {
          id: employee.manager.id,
          label: `${employee.manager.firstName} ${employee.manager.lastName} (${employee.manager.employeeCode})`,
        }
      : null,
  );

  const statusOptions = EMPLOYMENT_STATUSES.map((value) => ({
    value,
    label: t(EMPLOYMENT_STATUS_KEYS[value]),
  }));
  const typeOptions = EMPLOYMENT_TYPES.map((value) => ({
    value,
    label: t(EMPLOYMENT_TYPE_KEYS[value]),
  }));
  const genderOptions = GENDERS.map((value) => ({
    value,
    label: t(GENDER_KEYS[value]),
  }));

  return (
    <>
      <SheetHeader>
        <SheetTitle>{isEdit ? t("form.editTitle") : t("form.createTitle")}</SheetTitle>
        <SheetDescription>
          {isEdit
            ? t("form.editDescription", { name: employee?.fullName ?? "" })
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
          {lookupError ? (
            <Alert tone="warning">
              <AlertDescription>{t("form.lookupError")}</AlertDescription>
            </Alert>
          ) : null}

          <FormSection title={t("form.sections.identity")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="employee-code"
                label={t("fields.employeeCode")}
                required
                error={errors.employeeCode?.message}
              >
                <Input
                  id="employee-code"
                  autoComplete="off"
                  disabled={isPending}
                  aria-invalid={errors.employeeCode ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "employee-code",
                    errors.employeeCode?.message,
                  )}
                  {...register("employeeCode")}
                />
              </FormField>
              <div className="hidden sm:block" aria-hidden="true" />
              <FormField
                htmlFor="employee-first-name"
                label={t("fields.firstName")}
                required
                error={errors.firstName?.message}
              >
                <Input
                  id="employee-first-name"
                  autoComplete="given-name"
                  disabled={isPending}
                  aria-invalid={errors.firstName ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "employee-first-name",
                    errors.firstName?.message,
                  )}
                  {...register("firstName")}
                />
              </FormField>
              <FormField
                htmlFor="employee-last-name"
                label={t("fields.lastName")}
                required
                error={errors.lastName?.message}
              >
                <Input
                  id="employee-last-name"
                  autoComplete="family-name"
                  disabled={isPending}
                  aria-invalid={errors.lastName ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "employee-last-name",
                    errors.lastName?.message,
                  )}
                  {...register("lastName")}
                />
              </FormField>
              <FormField
                htmlFor="employee-email"
                label={t("fields.email")}
                error={errors.email?.message}
              >
                <Input
                  id="employee-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  disabled={isPending}
                  aria-invalid={errors.email ? true : undefined}
                  aria-describedby={fieldDescribedBy("employee-email", errors.email?.message)}
                  {...register("email")}
                />
              </FormField>
              <FormField
                htmlFor="employee-phone"
                label={t("fields.phone")}
                error={errors.phone?.message}
              >
                <Input
                  id="employee-phone"
                  type="tel"
                  autoComplete="tel"
                  disabled={isPending}
                  aria-invalid={errors.phone ? true : undefined}
                  aria-describedby={fieldDescribedBy("employee-phone", errors.phone?.message)}
                  {...register("phone")}
                />
              </FormField>
              <FormField
                htmlFor="employee-dob"
                label={t("fields.dateOfBirth")}
                error={errors.dateOfBirth?.message}
              >
                <Input
                  id="employee-dob"
                  type="date"
                  disabled={isPending}
                  aria-invalid={errors.dateOfBirth ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "employee-dob",
                    errors.dateOfBirth?.message,
                  )}
                  {...register("dateOfBirth")}
                />
              </FormField>
              <SelectField
                control={control}
                name="gender"
                id="employee-gender"
                label={t("fields.gender")}
                error={errors.gender?.message}
                options={genderOptions}
                emptyOptionLabel={t("placeholders.notSet")}
                disabled={isPending}
              />
            </div>
          </FormSection>

          <FormSection title={t("form.sections.employment")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="employee-joining"
                label={t("fields.dateOfJoining")}
                required
                error={errors.dateOfJoining?.message}
              >
                <Input
                  id="employee-joining"
                  type="date"
                  disabled={isPending}
                  aria-invalid={errors.dateOfJoining ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "employee-joining",
                    errors.dateOfJoining?.message,
                  )}
                  {...register("dateOfJoining")}
                />
              </FormField>
              <FormField
                htmlFor="employee-leaving"
                label={t("fields.dateOfLeaving")}
                error={errors.dateOfLeaving?.message}
                hint={t("form.hints.dateOfLeaving")}
              >
                <Input
                  id="employee-leaving"
                  type="date"
                  disabled={isPending}
                  aria-invalid={errors.dateOfLeaving ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "employee-leaving",
                    errors.dateOfLeaving?.message,
                    t("form.hints.dateOfLeaving"),
                  )}
                  {...register("dateOfLeaving")}
                />
              </FormField>
              <SelectField
                control={control}
                name="employmentStatus"
                id="employee-status"
                label={t("fields.employmentStatus")}
                required
                error={errors.employmentStatus?.message}
                options={statusOptions}
                disabled={isPending}
              />
              <SelectField
                control={control}
                name="employmentType"
                id="employee-type"
                label={t("fields.employmentType")}
                required
                error={errors.employmentType?.message}
                options={typeOptions}
                disabled={isPending}
              />
              {isEdit ? (
                <FormField
                  htmlFor="employee-effective-date"
                  label={t("fields.effectiveDate")}
                  error={errors.effectiveDate?.message}
                  hint={t("form.hints.effectiveDate")}
                  className="sm:col-span-2"
                >
                  <Input
                    id="employee-effective-date"
                    type="date"
                    disabled={isPending}
                    aria-invalid={errors.effectiveDate ? true : undefined}
                    aria-describedby={fieldDescribedBy(
                      "employee-effective-date",
                      errors.effectiveDate?.message,
                      t("form.hints.effectiveDate"),
                    )}
                    {...register("effectiveDate")}
                  />
                </FormField>
              ) : null}
            </div>
          </FormSection>

          <FormSection title={t("form.sections.assignment")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                control={control}
                name="departmentId"
                id="employee-department"
                label={t("fields.department")}
                error={errors.departmentId?.message}
                options={departmentOptions}
                emptyOptionLabel={t("placeholders.notSet")}
                disabled={isPending || !canLoadDepartments}
              />
              <SelectField
                control={control}
                name="designationId"
                id="employee-designation"
                label={t("fields.designation")}
                error={errors.designationId?.message}
                options={designationOptions}
                emptyOptionLabel={t("placeholders.notSet")}
                disabled={isPending || !canLoadDesignations}
              />
              <SelectField
                control={control}
                name="managerId"
                id="employee-manager"
                label={t("fields.manager")}
                error={errors.managerId?.message}
                options={managerOptions}
                emptyOptionLabel={t("placeholders.notSet")}
                disabled={isPending || !canLoadManagers}
              />
              <SelectField
                control={control}
                name="shiftId"
                id="employee-shift"
                label={t("fields.shift")}
                error={errors.shiftId?.message}
                options={shiftOptions}
                emptyOptionLabel={t("placeholders.notSet")}
                disabled={isPending || !canLoadShifts}
              />
              <SelectField
                control={control}
                name="userId"
                id="employee-user"
                label={t("fields.linkedUser")}
                error={errors.userId?.message}
                hint={t("form.hints.linkedUser")}
                options={userOptions}
                emptyOptionLabel={t("placeholders.notSet")}
                disabled={isPending || !canLoadUsers}
              />
            </div>
          </FormSection>

          <FormSection title={t("form.sections.address")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="employee-address"
                label={t("fields.address")}
                error={errors.address?.message}
                className="sm:col-span-2"
              >
                <Textarea
                  id="employee-address"
                  autoComplete="street-address"
                  rows={2}
                  disabled={isPending}
                  aria-invalid={errors.address ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "employee-address",
                    errors.address?.message,
                  )}
                  {...register("address")}
                />
              </FormField>
              <FormField
                htmlFor="employee-city"
                label={t("fields.city")}
                error={errors.city?.message}
              >
                <Input
                  id="employee-city"
                  autoComplete="address-level2"
                  disabled={isPending}
                  aria-invalid={errors.city ? true : undefined}
                  aria-describedby={fieldDescribedBy("employee-city", errors.city?.message)}
                  {...register("city")}
                />
              </FormField>
              <FormField
                htmlFor="employee-state"
                label={t("fields.state")}
                error={errors.state?.message}
              >
                <Input
                  id="employee-state"
                  autoComplete="address-level1"
                  disabled={isPending}
                  aria-invalid={errors.state ? true : undefined}
                  aria-describedby={fieldDescribedBy("employee-state", errors.state?.message)}
                  {...register("state")}
                />
              </FormField>
              <FormField
                htmlFor="employee-country"
                label={t("fields.country")}
                error={errors.country?.message}
              >
                <Input
                  id="employee-country"
                  autoComplete="country-name"
                  disabled={isPending}
                  aria-invalid={errors.country ? true : undefined}
                  aria-describedby={fieldDescribedBy("employee-country", errors.country?.message)}
                  {...register("country")}
                />
              </FormField>
              <FormField
                htmlFor="employee-postal"
                label={t("fields.postalCode")}
                error={errors.postalCode?.message}
              >
                <Input
                  id="employee-postal"
                  autoComplete="postal-code"
                  disabled={isPending}
                  aria-invalid={errors.postalCode ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "employee-postal",
                    errors.postalCode?.message,
                  )}
                  {...register("postalCode")}
                />
              </FormField>
            </div>
          </FormSection>

          <FormSection title={t("form.sections.emergency")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="employee-emergency-name"
                label={t("fields.emergencyContactName")}
                error={errors.emergencyContactName?.message}
              >
                <Input
                  id="employee-emergency-name"
                  autoComplete="off"
                  disabled={isPending}
                  aria-invalid={errors.emergencyContactName ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "employee-emergency-name",
                    errors.emergencyContactName?.message,
                  )}
                  {...register("emergencyContactName")}
                />
              </FormField>
              <FormField
                htmlFor="employee-emergency-phone"
                label={t("fields.emergencyContactPhone")}
                error={errors.emergencyContactPhone?.message}
              >
                <Input
                  id="employee-emergency-phone"
                  type="tel"
                  autoComplete="off"
                  disabled={isPending}
                  aria-invalid={errors.emergencyContactPhone ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "employee-emergency-phone",
                    errors.emergencyContactPhone?.message,
                  )}
                  {...register("emergencyContactPhone")}
                />
              </FormField>
            </div>
          </FormSection>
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

interface EmployeeFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee?: Employee | null;
  onSaved?: (employee: Employee) => void;
}

export function EmployeeFormSheet({
  open,
  onOpenChange,
  employee,
  onSaved,
}: EmployeeFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-2xl">
        {open ? (
          <EmployeeForm
            key={employee?.id ?? "create"}
            employee={employee}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
