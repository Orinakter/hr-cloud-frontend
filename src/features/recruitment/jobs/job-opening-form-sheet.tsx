"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Controller, useForm, useWatch, type Control } from "react-hook-form";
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
import { getDepartments, getDesignations } from "@/lib/api/departments";
import { createJobOpening, updateJobOpening } from "@/lib/api/recruitment";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import type { JobOpening } from "@/types/api";
import {
  DEPARTMENT_OPTIONS_QUERY,
  DESIGNATION_OPTIONS_QUERY,
  EMPLOYMENT_TYPE_KEYS,
  EMPLOYMENT_TYPE_VALUES,
  JOB_DESCRIPTION_MAX_LENGTH,
  JOB_LOCATION_MAX_LENGTH,
  JOB_REQUIREMENTS_MAX_LENGTH,
  JOB_SALARY_MAX_AMOUNT,
  JOB_STATUS_KEYS,
  JOB_STATUS_VALUES,
  JOB_TITLE_MAX_LENGTH,
  JOB_VACANCIES_MAX,
  JOB_VACANCIES_MIN,
} from "../recruitment-config";
import { resolveRecruitmentError } from "../recruitment-errors";
import { createJobOpeningSchema, type JobOpeningFormValues } from "./job-opening-schemas";
import {
  defaultJobOpeningFormValues,
  getJobOpeningInvalidationKeys,
  jobOpeningFormValuesToInput,
  jobOpeningToFormValues,
} from "./job-opening-utils";

const UNSET_VALUE = "__unset__";

interface SelectOption {
  value: string;
  label: string;
}

interface SelectFieldProps {
  control: Control<JobOpeningFormValues>;
  name: "departmentId" | "designationId" | "employmentType" | "status";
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

function withCurrentOption(
  options: readonly SelectOption[],
  current: { id: string; label: string } | null | undefined,
): SelectOption[] {
  if (!current || options.some((option) => option.value === current.id)) {
    return [...options];
  }
  return [...options, { value: current.id, label: current.label }];
}

interface JobOpeningFormProps {
  job?: JobOpening | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (job: JobOpening) => void;
}

function JobOpeningForm({ job, onOpenChange, onSaved }: JobOpeningFormProps) {
  const t = useTranslations("recruitment");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const { overview, hasFeature, isLoading: subscriptionLoading } = useSubscription();
  const [saveError, setSaveError] = useState<string | null>(null);

  const isEdit = Boolean(job);
  const defaultValues = useMemo(
    () => (job ? jobOpeningToFormValues(job) : defaultJobOpeningFormValues()),
    [job],
  );
  const schema = useMemo(() => createJobOpeningSchema(t), [t]);

  const hasCoreHr = !overview || hasFeature("core_hr");
  const canLoadDepartments =
    can(PERMISSIONS.DEPARTMENT_READ) && hasCoreHr && !subscriptionLoading;
  const canLoadDesignations =
    can(PERMISSIONS.DESIGNATION_READ) && hasCoreHr && !subscriptionLoading;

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

  const lookupError =
    (canLoadDepartments && departmentsQuery.isError) ||
    (canLoadDesignations && designationsQuery.isError);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<JobOpeningFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues,
  });

  const watchedCurrency = useWatch({ control, name: "currency" });
  const currencyLabel = watchedCurrency.trim().toUpperCase() || "USD";

  const mutation = useMutation({
    mutationFn: (values: JobOpeningFormValues) => {
      const input = jobOpeningFormValuesToInput(values);
      return job ? updateJobOpening(job.id, input) : createJobOpening(input);
    },
    onSuccess: async (saved) => {
      setSaveError(null);
      await Promise.all(
        getJobOpeningInvalidationKeys().map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      toast.success(isEdit ? t("form.updated") : t("form.created"));
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolveRecruitmentError(error, t));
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
    job?.department ? { id: job.department.id, label: job.department.name } : null,
  );
  const designationOptions = withCurrentOption(
    (designationsQuery.data?.data ?? []).map((designation) => ({
      value: designation.id,
      label: designation.title,
    })),
    job?.designation
      ? { id: job.designation.id, label: job.designation.title }
      : null,
  );
  const employmentTypeOptions = EMPLOYMENT_TYPE_VALUES.map((value) => ({
    value,
    label: t(EMPLOYMENT_TYPE_KEYS[value]),
  }));
  const statusOptions = JOB_STATUS_VALUES.map((value) => ({
    value,
    label: t(JOB_STATUS_KEYS[value]),
  }));

  const titleError = errors.title?.message;
  const descriptionError = errors.description?.message;
  const locationError = errors.location?.message;
  const requirementsError = errors.requirements?.message;
  const salaryMinError = errors.salaryMin?.message;
  const salaryMaxError = errors.salaryMax?.message;
  const currencyError = errors.currency?.message;
  const vacanciesError = errors.vacancies?.message;
  const closingDateError = errors.closingDate?.message;
  const employmentTypeError = errors.employmentType?.message;
  const statusError = errors.status?.message;

  const salaryHint = t("form.salaryHint", {
    currency: currencyLabel,
    max: JOB_SALARY_MAX_AMOUNT,
  });
  const vacanciesHint = t("form.vacanciesHint", {
    min: JOB_VACANCIES_MIN,
    max: JOB_VACANCIES_MAX,
  });

  return (
    <>
      <SheetHeader>
        <SheetTitle>{isEdit ? t("form.editTitle") : t("form.createTitle")}</SheetTitle>
        <SheetDescription>
          {isEdit
            ? t("form.editDescription", { title: job?.title ?? "" })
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

          <FormSection title={t("form.sectionRole")}>
            <FormField
              htmlFor="job-opening-title"
              label={t("form.titleLabel")}
              required
              error={titleError}
            >
              <Input
                id="job-opening-title"
                autoComplete="off"
                placeholder={t("form.titlePlaceholder")}
                maxLength={JOB_TITLE_MAX_LENGTH}
                disabled={isPending}
                aria-invalid={titleError ? true : undefined}
                aria-describedby={fieldDescribedBy("job-opening-title", titleError)}
                {...register("title")}
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                control={control}
                name="departmentId"
                id="job-opening-department"
                label={t("form.departmentLabel")}
                error={errors.departmentId?.message}
                options={departmentOptions}
                emptyOptionLabel={t("form.departmentUnset")}
                disabled={isPending || !canLoadDepartments}
              />
              <SelectField
                control={control}
                name="designationId"
                id="job-opening-designation"
                label={t("form.designationLabel")}
                error={errors.designationId?.message}
                options={designationOptions}
                emptyOptionLabel={t("form.designationUnset")}
                disabled={isPending || !canLoadDesignations}
              />
              <FormField
                htmlFor="job-opening-location"
                label={t("form.locationLabel")}
                error={locationError}
              >
                <Input
                  id="job-opening-location"
                  autoComplete="off"
                  placeholder={t("form.locationPlaceholder")}
                  maxLength={JOB_LOCATION_MAX_LENGTH}
                  disabled={isPending}
                  aria-invalid={locationError ? true : undefined}
                  aria-describedby={fieldDescribedBy("job-opening-location", locationError)}
                  {...register("location")}
                />
              </FormField>
              <SelectField
                control={control}
                name="employmentType"
                id="job-opening-employment-type"
                label={t("form.employmentTypeLabel")}
                required
                error={employmentTypeError}
                options={employmentTypeOptions}
                disabled={isPending}
              />
            </div>

            <FormField
              htmlFor="job-opening-description"
              label={t("form.descriptionLabel")}
              required
              error={descriptionError}
            >
              <Textarea
                id="job-opening-description"
                placeholder={t("form.descriptionPlaceholder")}
                rows={4}
                maxLength={JOB_DESCRIPTION_MAX_LENGTH}
                disabled={isPending}
                aria-invalid={descriptionError ? true : undefined}
                aria-describedby={fieldDescribedBy("job-opening-description", descriptionError)}
                {...register("description")}
              />
            </FormField>

            <FormField
              htmlFor="job-opening-requirements"
              label={t("form.requirementsLabel")}
              error={requirementsError}
            >
              <Textarea
                id="job-opening-requirements"
                placeholder={t("form.requirementsPlaceholder")}
                rows={3}
                maxLength={JOB_REQUIREMENTS_MAX_LENGTH}
                disabled={isPending}
                aria-invalid={requirementsError ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "job-opening-requirements",
                  requirementsError,
                )}
                {...register("requirements")}
              />
            </FormField>
          </FormSection>

          <FormSection title={t("form.sectionCompensation")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="job-opening-salary-min"
                label={t("form.salaryMinLabel")}
                error={salaryMinError}
                hint={salaryHint}
              >
                <Input
                  id="job-opening-salary-min"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder={t("form.salaryPlaceholder")}
                  disabled={isPending}
                  aria-invalid={salaryMinError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "job-opening-salary-min",
                    salaryMinError,
                    salaryHint,
                  )}
                  {...register("salaryMin")}
                />
              </FormField>
              <FormField
                htmlFor="job-opening-salary-max"
                label={t("form.salaryMaxLabel")}
                error={salaryMaxError}
                hint={salaryHint}
              >
                <Input
                  id="job-opening-salary-max"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder={t("form.salaryPlaceholder")}
                  disabled={isPending}
                  aria-invalid={salaryMaxError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "job-opening-salary-max",
                    salaryMaxError,
                    salaryHint,
                  )}
                  {...register("salaryMax")}
                />
              </FormField>
              <FormField
                htmlFor="job-opening-currency"
                label={t("form.currencyLabel")}
                required
                error={currencyError}
                hint={t("form.currencyHint")}
              >
                <Input
                  id="job-opening-currency"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={3}
                  className="uppercase"
                  disabled={isPending}
                  aria-invalid={currencyError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "job-opening-currency",
                    currencyError,
                    t("form.currencyHint"),
                  )}
                  {...register("currency")}
                />
              </FormField>
              <FormField
                htmlFor="job-opening-vacancies"
                label={t("form.vacanciesLabel")}
                required
                error={vacanciesError}
                hint={vacanciesHint}
              >
                <Input
                  id="job-opening-vacancies"
                  type="number"
                  min={JOB_VACANCIES_MIN}
                  max={JOB_VACANCIES_MAX}
                  step={1}
                  inputMode="numeric"
                  disabled={isPending}
                  aria-invalid={vacanciesError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "job-opening-vacancies",
                    vacanciesError,
                    vacanciesHint,
                  )}
                  {...register("vacancies")}
                />
              </FormField>
            </div>
          </FormSection>

          <FormSection title={t("form.sectionPublishing")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                control={control}
                name="status"
                id="job-opening-status"
                label={t("form.statusLabel")}
                required
                error={statusError}
                options={statusOptions}
                disabled={isPending}
              />
              <FormField
                htmlFor="job-opening-closing-date"
                label={t("form.closingDateLabel")}
                error={closingDateError}
                hint={t("form.closingDateHint")}
              >
                <Input
                  id="job-opening-closing-date"
                  type="date"
                  disabled={isPending}
                  aria-invalid={closingDateError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "job-opening-closing-date",
                    closingDateError,
                    t("form.closingDateHint"),
                  )}
                  {...register("closingDate")}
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

interface JobOpeningFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  job?: JobOpening | null;
  onSaved?: (job: JobOpening) => void;
}

export function JobOpeningFormSheet({
  open,
  onOpenChange,
  job,
  onSaved,
}: JobOpeningFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-2xl">
        {open ? (
          <JobOpeningForm
            key={job?.id ?? "create"}
            job={job}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
