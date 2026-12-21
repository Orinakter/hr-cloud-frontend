"use client";

import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { useTranslations } from "next-intl";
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
import { createDepartment, updateDepartment } from "@/lib/api/departments";
import { getEmployees } from "@/lib/api/employees";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import type { Department, DepartmentManager } from "@/types/api";
import { DEPARTMENT_MANAGER_OPTIONS_QUERY } from "./department-config";
import { resolveDepartmentError } from "./department-errors";
import { createDepartmentSchema, type DepartmentFormValues } from "./department-schemas";
import {
  departmentManagerLabel,
  departmentToFormValues,
  formValuesToDepartmentInput,
  formValuesToUpdateDepartmentInput,
} from "./department-utils";

const UNSET_VALUE = "__unset__";

interface ManagerOption {
  value: string;
  label: string;
}

function withCurrentManagerOption(
  options: readonly ManagerOption[],
  current: DepartmentManager | null | undefined,
): ManagerOption[] {
  if (!current || options.some((option) => option.value === current.id)) {
    return [...options];
  }
  return [...options, { value: current.id, label: departmentManagerLabel(current) }];
}

interface DepartmentFormProps {
  department?: Department | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (department: Department) => void;
}

function DepartmentForm({ department, onOpenChange, onSaved }: DepartmentFormProps) {
  const t = useTranslations("departments");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const { overview, hasFeature } = useSubscription();
  const [saveError, setSaveError] = useState<string | null>(null);

  const isEdit = Boolean(department);
  const schema = useMemo(() => createDepartmentSchema(t), [t]);
  const canLoadManagers =
    can(PERMISSIONS.EMPLOYEE_READ) && (!overview || hasFeature("core_hr"));

  const managersQuery = useQuery({
    queryKey: queryKeys.employees.list(DEPARTMENT_MANAGER_OPTIONS_QUERY),
    queryFn: () => getEmployees({ ...DEPARTMENT_MANAGER_OPTIONS_QUERY }),
    enabled: canLoadManagers,
    retry: false,
    staleTime: 60_000,
  });

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<DepartmentFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: departmentToFormValues(department),
  });

  const mutation = useMutation({
    mutationFn: (values: DepartmentFormValues) =>
      department
        ? updateDepartment(department.id, formValuesToUpdateDepartmentInput(values))
        : createDepartment(formValuesToDepartmentInput(values)),
    onSuccess: async (saved) => {
      setSaveError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.departments.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.employees.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard }),
      ]);
      toast.success(isEdit ? t("form.updated") : t("form.created"));
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolveDepartmentError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const onSubmit = handleSubmit((values) => {
    setSaveError(null);
    mutation.mutate(values);
  });

  const managerOptions = withCurrentManagerOption(
    (managersQuery.data?.data ?? []).map((employee) => ({
      value: employee.id,
      label: departmentManagerLabel(employee),
    })),
    department?.manager,
  );

  const managerHint =
    canLoadManagers && managersQuery.isLoading
      ? t("form.managersLoading")
      : canLoadManagers && managersQuery.isError
        ? t("form.lookupError")
        : canLoadManagers && managerOptions.length === 0
          ? t("form.managersEmpty")
          : t("form.managerHint");

  const nameError = errors.name?.message;
  const descriptionError = errors.description?.message;
  const managerError = errors.managerId?.message;

  return (
    <>
      <SheetHeader>
        <SheetTitle>{isEdit ? t("form.editTitle") : t("form.createTitle")}</SheetTitle>
        <SheetDescription>
          {isEdit
            ? t("form.editDescription", { name: department?.name ?? "" })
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
            htmlFor="department-name"
            label={t("form.nameLabel")}
            required
            error={nameError}
          >
            <Input
              id="department-name"
              autoComplete="off"
              placeholder={t("form.namePlaceholder")}
              disabled={isPending}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={fieldDescribedBy("department-name", nameError)}
              {...register("name")}
            />
          </FormField>

          <FormField
            htmlFor="department-description"
            label={t("form.descriptionLabel")}
            error={descriptionError}
          >
            <Textarea
              id="department-description"
              placeholder={t("form.descriptionPlaceholder")}
              rows={4}
              disabled={isPending}
              aria-invalid={descriptionError ? true : undefined}
              aria-describedby={fieldDescribedBy("department-description", descriptionError)}
              {...register("description")}
            />
          </FormField>

          <FormField
            htmlFor="department-manager"
            label={t("form.managerLabel")}
            error={managerError}
            hint={managerHint}
          >
            <Controller
              control={control}
              name="managerId"
              render={({ field }) => (
                <Select
                  value={field.value === "" ? UNSET_VALUE : field.value}
                  onValueChange={(value) => {
                    field.onChange(value === UNSET_VALUE ? "" : value);
                  }}
                  disabled={isPending || !canLoadManagers || managersQuery.isLoading}
                >
                  <SelectTrigger
                    id="department-manager"
                    aria-label={t("form.managerLabel")}
                    aria-invalid={managerError ? true : undefined}
                    aria-describedby={fieldDescribedBy(
                      "department-manager",
                      managerError,
                      managerHint,
                    )}
                    onBlur={field.onBlur}
                  >
                    <SelectValue placeholder={t("form.managerPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={UNSET_VALUE}>{t("form.noManagerOption")}</SelectItem>
                    {managerOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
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

interface DepartmentFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  department?: Department | null;
  onSaved?: (department: Department) => void;
}

export function DepartmentFormSheet({
  open,
  onOpenChange,
  department,
  onSaved,
}: DepartmentFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {open ? (
          <DepartmentForm
            key={department?.id ?? "create"}
            department={department}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
