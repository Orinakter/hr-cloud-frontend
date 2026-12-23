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
import { createGoal, updateGoal } from "@/lib/api/performance";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import type { Goal } from "@/types/api";
import {
  GOAL_DESCRIPTION_MAX_LENGTH,
  GOAL_PROGRESS_MAX,
  GOAL_PROGRESS_MIN,
  GOAL_STATUS_KEYS,
  GOAL_STATUS_VALUES,
  GOAL_TITLE_MAX_LENGTH,
  REVIEW_EMPLOYEE_OPTIONS_QUERY,
} from "./performance-config";
import { resolvePerformanceError } from "./performance-errors";
import { createGoalFormSchema, type GoalFormValues } from "./goal-schemas";
import {
  defaultGoalFormValues,
  getGoalInvalidationKeys,
  goalFormValuesToCreateInput,
  goalFormValuesToUpdateInput,
  goalToFormValues,
} from "./goal-utils";

interface SelectOption {
  value: string;
  label: string;
}

interface SelectFieldProps {
  control: Control<GoalFormValues>;
  name: "employeeId" | "status";
  id: string;
  label: string;
  error?: string;
  hint?: string;
  placeholder?: string;
  options: readonly SelectOption[];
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
  placeholder,
  options,
  disabled,
  required,
}: SelectFieldProps) {
  const describedBy = fieldDescribedBy(id, error, hint);
  return (
    <FormField htmlFor={id} label={label} required={required} error={error} hint={hint}>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
            <SelectTrigger
              id={id}
              aria-label={label}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy}
              onBlur={field.onBlur}
            >
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
    </FormField>
  );
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 border-t border-border pt-5 first:border-t-0 first:pt-0">
      <h3 className="font-display text-sm font-semibold uppercase tracking-[0.06em] text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

interface GoalFormProps {
  goal?: Goal | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (goal: Goal) => void;
}

function GoalForm({ goal, onOpenChange, onSaved }: GoalFormProps) {
  const t = useTranslations("performance");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const { can, user } = useAuth();
  const { overview, hasFeature, isLoading: subscriptionLoading } = useSubscription();
  const [saveError, setSaveError] = useState<string | null>(null);

  const isEdit = Boolean(goal);
  const defaultValues = useMemo(
    () => (goal ? goalToFormValues(goal) : defaultGoalFormValues()),
    [goal],
  );
  const schema = useMemo(() => createGoalFormSchema(t), [t]);

  const canReadEmployees = can(PERMISSIONS.EMPLOYEE_READ);
  const featureAllowed = !overview || hasFeature("performance");
  const canLoadEmployees =
    canReadEmployees && !subscriptionLoading && featureAllowed && !isEdit;

  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list(REVIEW_EMPLOYEE_OPTIONS_QUERY),
    queryFn: () => getEmployees({ ...REVIEW_EMPLOYEE_OPTIONS_QUERY }),
    enabled: canLoadEmployees,
    retry: false,
    staleTime: 60_000,
  });

  const lookupError = !isEdit && canLoadEmployees && employeesQuery.isError;
  const lookupRestricted = !isEdit && !canReadEmployees;
  const selfEmployeeId = user?.employeeId ?? null;
  const useManualEmployeeInput = !isEdit && !canReadEmployees && !selfEmployeeId;

  const employeeOptions = useMemo<SelectOption[]>(() => {
    if (isEdit && goal) {
      return [{ value: goal.employeeId, label: goal.employee.fullName }];
    }
    if (canReadEmployees) {
      return (employeesQuery.data?.data ?? []).map((employee) => ({
        value: employee.id,
        label:
          user?.employeeId === employee.id
            ? t("goalForm.employeeSelfOption", { name: employee.fullName })
            : employee.fullName,
      }));
    }
    if (selfEmployeeId && user) {
      return [
        {
          value: selfEmployeeId,
          label: t("goalForm.employeeSelfOption", { name: user.name }),
        },
      ];
    }
    return [];
  }, [canReadEmployees, employeesQuery.data?.data, goal, isEdit, selfEmployeeId, t, user]);

  const statusOptions = useMemo<SelectOption[]>(
    () =>
      GOAL_STATUS_VALUES.map((value) => ({
        value,
        label: t(GOAL_STATUS_KEYS[value]),
      })),
    [t],
  );

  const lookupEmpty =
    !isEdit &&
    canLoadEmployees &&
    employeesQuery.isSuccess &&
    employeeOptions.length === 0;

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<GoalFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues,
  });

  const mutation = useMutation({
    mutationFn: (values: GoalFormValues) =>
      goal
        ? updateGoal(goal.id, goalFormValuesToUpdateInput(values))
        : createGoal(goalFormValuesToCreateInput(values)),
    onSuccess: async (saved) => {
      setSaveError(null);
      const keys = getGoalInvalidationKeys({ goalId: saved.id });
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(isEdit ? t("goalForm.updated") : t("goalForm.created"));
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolvePerformanceError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const onSubmit = handleSubmit((values) => {
    setSaveError(null);
    mutation.mutate(values);
  });

  const employeeError = errors.employeeId?.message;
  const titleError = errors.title?.message;
  const descriptionError = errors.description?.message;
  const dueDateError = errors.dueDate?.message;
  const statusError = errors.status?.message;
  const progressError = errors.progress?.message;
  const dueDateHint = t("goalForm.dueDateHint");
  const progressHint = t("goalForm.progressHint");

  return (
    <>
      <SheetHeader>
        <SheetTitle>
          {isEdit ? t("goalForm.editTitle") : t("goalForm.createTitle")}
        </SheetTitle>
        <SheetDescription>
          {isEdit
            ? t("goalForm.editDescription", {
                name: goal?.employee.fullName ?? "",
              })
            : t("goalForm.createDescription")}
        </SheetDescription>
      </SheetHeader>
      <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          {saveError ? (
            <Alert tone="danger">
              <AlertTitle>{t("goalForm.saveErrorTitle")}</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          ) : null}
          {lookupError ? (
            <Alert tone="warning">
              <AlertDescription>{t("goalForm.lookupError")}</AlertDescription>
            </Alert>
          ) : null}
          {lookupRestricted ? (
            <Alert tone="warning">
              <AlertDescription>{t("goalForm.employeeLookupRestricted")}</AlertDescription>
            </Alert>
          ) : null}

          <FormSection title={t("goalForm.sectionEmployee")}>
            <div className="grid gap-4 sm:grid-cols-2">
              {isEdit && goal ? (
                <FormField
                  htmlFor="goal-employee"
                  label={t("goalForm.employeeLabel")}
                  hint={t("goalForm.employeeLockedHint")}
                >
                  <Input id="goal-employee" value={goal.employee.fullName} readOnly />
                  <input type="hidden" {...register("employeeId")} />
                </FormField>
              ) : useManualEmployeeInput ? (
                <FormField
                  htmlFor="goal-employee"
                  label={t("goalForm.employeeLabel")}
                  required
                  error={employeeError}
                  hint={t("goalForm.employeeHint")}
                >
                  <Input
                    id="goal-employee"
                    autoComplete="off"
                    placeholder={t("goalForm.employeePlaceholder")}
                    disabled={isPending}
                    aria-invalid={employeeError ? true : undefined}
                    aria-describedby={fieldDescribedBy(
                      "goal-employee",
                      employeeError,
                      t("goalForm.employeeHint"),
                    )}
                    {...register("employeeId")}
                  />
                </FormField>
              ) : (
                <SelectField
                  control={control}
                  name="employeeId"
                  id="goal-employee"
                  label={t("goalForm.employeeLabel")}
                  required
                  error={employeeError}
                  hint={
                    lookupEmpty
                      ? t("goalForm.employeeLookupEmpty")
                      : t("goalForm.employeeHint")
                  }
                  placeholder={t("goalForm.employeePlaceholder")}
                  options={employeeOptions}
                  disabled={
                    isPending ||
                    (canReadEmployees &&
                      (employeesQuery.isLoading ||
                        employeesQuery.isError ||
                        employeeOptions.length === 0))
                  }
                />
              )}
              <FormField
                htmlFor="goal-title"
                label={t("goalForm.titleLabel")}
                required
                error={titleError}
              >
                <Input
                  id="goal-title"
                  autoComplete="off"
                  placeholder={t("goalForm.titlePlaceholder")}
                  maxLength={GOAL_TITLE_MAX_LENGTH}
                  disabled={isPending}
                  aria-invalid={titleError ? true : undefined}
                  aria-describedby={fieldDescribedBy("goal-title", titleError)}
                  {...register("title")}
                />
              </FormField>
            </div>
            <FormField
              htmlFor="goal-description"
              label={t("goalForm.descriptionLabel")}
              error={descriptionError}
            >
              <Textarea
                id="goal-description"
                placeholder={t("goalForm.descriptionPlaceholder")}
                rows={4}
                maxLength={GOAL_DESCRIPTION_MAX_LENGTH}
                disabled={isPending}
                aria-invalid={descriptionError ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "goal-description",
                  descriptionError,
                )}
                {...register("description")}
              />
            </FormField>
          </FormSection>

          <FormSection title={t("goalForm.sectionDetails")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="goal-due-date"
                label={t("goalForm.dueDateLabel")}
                error={dueDateError}
                hint={dueDateHint}
              >
                <Input
                  id="goal-due-date"
                  type="date"
                  disabled={isPending}
                  aria-invalid={dueDateError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "goal-due-date",
                    dueDateError,
                    dueDateHint,
                  )}
                  {...register("dueDate")}
                />
              </FormField>
            </div>
          </FormSection>

          <FormSection title={t("goalForm.sectionProgress")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                control={control}
                name="status"
                id="goal-status"
                label={t("goalForm.statusLabel")}
                error={statusError}
                options={statusOptions}
                disabled={isPending}
              />
              <FormField
                htmlFor="goal-progress"
                label={t("goalForm.progressLabel")}
                error={progressError}
                hint={progressHint}
              >
                <Input
                  id="goal-progress"
                  type="number"
                  inputMode="numeric"
                  min={GOAL_PROGRESS_MIN}
                  max={GOAL_PROGRESS_MAX}
                  step={1}
                  disabled={isPending}
                  aria-invalid={progressError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "goal-progress",
                    progressError,
                    progressHint,
                  )}
                  {...register("progress")}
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
              ? t("goalForm.saving")
              : isEdit
                ? t("goalForm.submitEdit")
                : t("goalForm.submitCreate")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface GoalFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal?: Goal | null;
  onSaved?: (goal: Goal) => void;
}

export function GoalFormSheet({
  open,
  onOpenChange,
  goal,
  onSaved,
}: GoalFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-2xl">
        {open ? (
          <GoalForm
            key={goal?.id ?? "create"}
            goal={goal}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
