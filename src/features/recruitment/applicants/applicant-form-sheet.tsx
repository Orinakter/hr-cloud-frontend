"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Controller, useForm, type Control } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { createApplicant, getJobOpenings, updateApplicant } from "@/lib/api/recruitment";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatNumber } from "@/lib/utils/format";
import type { Applicant } from "@/types/api";
import {
  APPLICANT_EMAIL_MAX_LENGTH,
  APPLICANT_NAME_MAX_LENGTH,
  APPLICANT_NOTES_MAX_LENGTH,
  APPLICANT_PHONE_MAX_LENGTH,
  APPLICANT_RATING_MAX,
  APPLICANT_RATING_MIN,
  APPLICANT_SOURCE_MAX_LENGTH,
  JOB_OPENING_OPTIONS_QUERY,
} from "../recruitment-config";
import { resolveRecruitmentError } from "../recruitment-errors";
import { createApplicantFormSchema, type ApplicantFormValues } from "./applicant-schemas";
import {
  applicantFormValuesToCreateInput,
  applicantFormValuesToUpdateInput,
  applicantToFormValues,
  defaultApplicantFormValues,
  getApplicantInvalidationKeys,
} from "./applicant-utils";

const UNSET_VALUE = "__unset__";

const RATING_VALUES = Array.from(
  { length: APPLICANT_RATING_MAX - APPLICANT_RATING_MIN + 1 },
  (_, index) => String(APPLICANT_RATING_MIN + index),
);

interface SelectOption {
  value: string;
  label: string;
}

interface SelectFieldProps {
  control: Control<ApplicantFormValues>;
  name: "jobOpeningId" | "rating";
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

interface ApplicantFormProps {
  applicant?: Applicant | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (applicant: Applicant) => void;
}

function ApplicantForm({ applicant, onOpenChange, onSaved }: ApplicantFormProps) {
  const t = useTranslations("recruitment");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const { overview, hasFeature, isLoading: subscriptionLoading } = useSubscription();
  const [saveError, setSaveError] = useState<string | null>(null);

  const isEdit = Boolean(applicant);
  const defaultValues = useMemo(
    () => (applicant ? applicantToFormValues(applicant) : defaultApplicantFormValues()),
    [applicant],
  );
  const schema = useMemo(() => createApplicantFormSchema(t), [t]);

  const featureAllowed = !overview || hasFeature("recruitment");
  const canLoadJobs =
    can(PERMISSIONS.RECRUITMENT_READ) && !subscriptionLoading && featureAllowed;

  const jobsQuery = useQuery({
    queryKey: queryKeys.recruitment.jobs(JOB_OPENING_OPTIONS_QUERY),
    queryFn: () => getJobOpenings({ ...JOB_OPENING_OPTIONS_QUERY }),
    enabled: !isEdit && canLoadJobs,
    retry: false,
    staleTime: 60_000,
  });

  const lookupError = !isEdit && canLoadJobs && jobsQuery.isError;

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ApplicantFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues,
  });

  const mutation = useMutation({
    mutationFn: (values: ApplicantFormValues) =>
      applicant
        ? updateApplicant(applicant.id, applicantFormValuesToUpdateInput(values))
        : createApplicant(applicantFormValuesToCreateInput(values)),
    onSuccess: async (saved) => {
      setSaveError(null);
      const keys = getApplicantInvalidationKeys({
        jobOpeningId: saved.jobOpeningId,
        applicantId: saved.id,
      });
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(isEdit ? t("applicantForm.updated") : t("applicantForm.created"));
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

  const jobOptions = (jobsQuery.data?.data ?? [])
    .filter((job) => job.status !== "CLOSED")
    .map((job) => ({ value: job.id, label: job.title }));
  const ratingOptions = RATING_VALUES.map((value) => ({
    value,
    label: formatNumber(Number(value), locale),
  }));

  const jobError = errors.jobOpeningId?.message;
  const firstNameError = errors.firstName?.message;
  const lastNameError = errors.lastName?.message;
  const emailError = errors.email?.message;
  const phoneError = errors.phone?.message;
  const sourceError = errors.source?.message;
  const ratingError = errors.rating?.message;
  const notesError = errors.notes?.message;
  const appliedAtError = errors.appliedAt?.message;

  return (
    <>
      <SheetHeader>
        <SheetTitle>
          {isEdit ? t("applicantForm.editTitle") : t("applicantForm.createTitle")}
        </SheetTitle>
        <SheetDescription>
          {isEdit
            ? t("applicantForm.editDescription", { name: applicant?.fullName ?? "" })
            : t("applicantForm.createDescription")}
        </SheetDescription>
      </SheetHeader>
      <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          {saveError ? (
            <Alert tone="danger">
              <AlertTitle>{t("applicantForm.saveErrorTitle")}</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          ) : null}
          {lookupError ? (
            <Alert tone="warning">
              <AlertDescription>{t("applicantForm.lookupError")}</AlertDescription>
            </Alert>
          ) : null}

          <FormSection title={t("applicantForm.sectionCandidate")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="applicant-first-name"
                label={t("applicantForm.firstNameLabel")}
                required
                error={firstNameError}
              >
                <Input
                  id="applicant-first-name"
                  autoComplete="off"
                  placeholder={t("applicantForm.firstNamePlaceholder")}
                  maxLength={APPLICANT_NAME_MAX_LENGTH}
                  disabled={isPending}
                  aria-invalid={firstNameError ? true : undefined}
                  aria-describedby={fieldDescribedBy("applicant-first-name", firstNameError)}
                  {...register("firstName")}
                />
              </FormField>
              <FormField
                htmlFor="applicant-last-name"
                label={t("applicantForm.lastNameLabel")}
                required
                error={lastNameError}
              >
                <Input
                  id="applicant-last-name"
                  autoComplete="off"
                  placeholder={t("applicantForm.lastNamePlaceholder")}
                  maxLength={APPLICANT_NAME_MAX_LENGTH}
                  disabled={isPending}
                  aria-invalid={lastNameError ? true : undefined}
                  aria-describedby={fieldDescribedBy("applicant-last-name", lastNameError)}
                  {...register("lastName")}
                />
              </FormField>
              <FormField
                htmlFor="applicant-email"
                label={t("applicantForm.emailLabel")}
                required
                error={emailError}
              >
                <Input
                  id="applicant-email"
                  type="email"
                  autoComplete="off"
                  placeholder={t("applicantForm.emailPlaceholder")}
                  maxLength={APPLICANT_EMAIL_MAX_LENGTH}
                  disabled={isPending}
                  aria-invalid={emailError ? true : undefined}
                  aria-describedby={fieldDescribedBy("applicant-email", emailError)}
                  {...register("email")}
                />
              </FormField>
              <FormField
                htmlFor="applicant-phone"
                label={t("applicantForm.phoneLabel")}
                error={phoneError}
              >
                <Input
                  id="applicant-phone"
                  type="tel"
                  autoComplete="off"
                  placeholder={t("applicantForm.phonePlaceholder")}
                  maxLength={APPLICANT_PHONE_MAX_LENGTH}
                  disabled={isPending}
                  aria-invalid={phoneError ? true : undefined}
                  aria-describedby={fieldDescribedBy("applicant-phone", phoneError)}
                  {...register("phone")}
                />
              </FormField>
            </div>
          </FormSection>

          <FormSection title={t("applicantForm.sectionApplication")}>
            {isEdit ? (
              <FormField
                htmlFor="applicant-job-opening"
                label={t("applicantForm.jobOpeningLabel")}
              >
                <Input
                  id="applicant-job-opening"
                  value={applicant?.jobOpening.title ?? ""}
                  readOnly
                />
              </FormField>
            ) : (
              <SelectField
                control={control}
                name="jobOpeningId"
                id="applicant-job-opening"
                label={t("applicantForm.jobOpeningLabel")}
                required
                error={jobError}
                hint={t("applicantForm.jobOpeningHint")}
                options={jobOptions}
                emptyOptionLabel={t("applicantForm.jobOpeningUnset")}
                disabled={isPending || !canLoadJobs}
              />
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="applicant-source"
                label={t("applicantForm.sourceLabel")}
                error={sourceError}
              >
                <Input
                  id="applicant-source"
                  autoComplete="off"
                  placeholder={t("applicantForm.sourcePlaceholder")}
                  maxLength={APPLICANT_SOURCE_MAX_LENGTH}
                  disabled={isPending}
                  aria-invalid={sourceError ? true : undefined}
                  aria-describedby={fieldDescribedBy("applicant-source", sourceError)}
                  {...register("source")}
                />
              </FormField>
              <SelectField
                control={control}
                name="rating"
                id="applicant-rating"
                label={t("applicantForm.ratingLabel")}
                error={ratingError}
                options={ratingOptions}
                emptyOptionLabel={t("applicantForm.ratingUnset")}
                disabled={isPending}
              />
              {!isEdit ? (
                <FormField
                  htmlFor="applicant-applied-at"
                  label={t("applicantForm.appliedAtLabel")}
                  error={appliedAtError}
                  hint={t("applicantForm.appliedAtHint")}
                >
                  <Input
                    id="applicant-applied-at"
                    type="datetime-local"
                    disabled={isPending}
                    aria-invalid={appliedAtError ? true : undefined}
                    aria-describedby={fieldDescribedBy(
                      "applicant-applied-at",
                      appliedAtError,
                      t("applicantForm.appliedAtHint"),
                    )}
                    {...register("appliedAt")}
                  />
                </FormField>
              ) : null}
            </div>

            <FormField
              htmlFor="applicant-notes"
              label={t("applicantForm.notesLabel")}
              error={notesError}
            >
              <Textarea
                id="applicant-notes"
                placeholder={t("applicantForm.notesPlaceholder")}
                rows={4}
                maxLength={APPLICANT_NOTES_MAX_LENGTH}
                disabled={isPending}
                aria-invalid={notesError ? true : undefined}
                aria-describedby={fieldDescribedBy("applicant-notes", notesError)}
                {...register("notes")}
              />
            </FormField>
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
              ? t("applicantForm.saving")
              : isEdit
                ? t("applicantForm.submitEdit")
                : t("applicantForm.submitCreate")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface ApplicantFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicant?: Applicant | null;
  onSaved?: (applicant: Applicant) => void;
}

export function ApplicantFormSheet({
  open,
  onOpenChange,
  applicant,
  onSaved,
}: ApplicantFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-2xl">
        {open ? (
          <ApplicantForm
            key={applicant?.id ?? "create"}
            applicant={applicant}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
