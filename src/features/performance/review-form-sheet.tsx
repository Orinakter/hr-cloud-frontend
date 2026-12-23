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
import { getEmployees } from "@/lib/api/employees";
import {
  createReview,
  updateReview,
} from "@/lib/api/performance";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatNumber } from "@/lib/utils/format";
import type { PerformanceReview } from "@/types/api";
import {
  REVIEW_CYCLE_NAME_MAX_LENGTH,
  REVIEW_EMPLOYEE_OPTIONS_QUERY,
  REVIEW_RATING_MAX,
  REVIEW_RATING_MIN,
  REVIEW_TEXT_MAX_LENGTH,
} from "./performance-config";
import { resolvePerformanceError } from "./performance-errors";
import { createReviewFormSchema, type ReviewFormValues } from "./review-schemas";
import {
  defaultReviewFormValues,
  getReviewInvalidationKeys,
  reviewFormValuesToCreateInput,
  reviewFormValuesToUpdateInput,
  reviewToFormValues,
} from "./review-utils";

const UNSET_VALUE = "__unset__";

const RATING_VALUES = Array.from(
  { length: REVIEW_RATING_MAX - REVIEW_RATING_MIN + 1 },
  (_, index) => String(REVIEW_RATING_MIN + index),
);

interface SelectOption {
  value: string;
  label: string;
}

interface SelectFieldProps {
  control: Control<ReviewFormValues>;
  name: "employeeId" | "overallRating";
  id: string;
  label: string;
  error?: string;
  hint?: string;
  placeholder?: string;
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
  placeholder,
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
          const value =
            field.value === "" && emptyOptionLabel ? UNSET_VALUE : field.value;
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
                <SelectValue placeholder={placeholder} />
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

interface ReviewFormProps {
  review?: PerformanceReview | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (review: PerformanceReview) => void;
}

function ReviewForm({ review, onOpenChange, onSaved }: ReviewFormProps) {
  const t = useTranslations("performance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can, user } = useAuth();
  const { overview, hasFeature, isLoading: subscriptionLoading } = useSubscription();
  const [saveError, setSaveError] = useState<string | null>(null);

  const isEdit = Boolean(review);
  const defaultValues = useMemo(
    () => (review ? reviewToFormValues(review) : defaultReviewFormValues()),
    [review],
  );
  const schema = useMemo(() => createReviewFormSchema(t), [t]);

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
  const useManualEmployeeInput =
    !isEdit && !canReadEmployees && !selfEmployeeId;

  const employeeOptions = useMemo<SelectOption[]>(() => {
    if (isEdit && review) {
      return [
        {
          value: review.employeeId,
          label: review.employee.fullName,
        },
      ];
    }
    if (canReadEmployees) {
      return (employeesQuery.data?.data ?? []).map((employee) => ({
        value: employee.id,
        label:
          user?.employeeId === employee.id
            ? t("reviewForm.employeeSelfOption", { name: employee.fullName })
            : employee.fullName,
      }));
    }
    if (selfEmployeeId && user) {
      return [
        {
          value: selfEmployeeId,
          label: t("reviewForm.employeeSelfOption", { name: user.name }),
        },
      ];
    }
    return [];
  }, [canReadEmployees, employeesQuery.data?.data, isEdit, review, selfEmployeeId, t, user]);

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
  } = useForm<ReviewFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues,
  });

  const mutation = useMutation({
    mutationFn: (values: ReviewFormValues) =>
      review
        ? updateReview(review.id, reviewFormValuesToUpdateInput(values))
        : createReview(reviewFormValuesToCreateInput(values)),
    onSuccess: async (saved) => {
      setSaveError(null);
      const keys = getReviewInvalidationKeys({ reviewId: saved.id });
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(isEdit ? t("reviewForm.updated") : t("reviewForm.created"));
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

  const ratingOptions = RATING_VALUES.map((value) => ({
    value,
    label: t("reviewForm.ratingOption", {
      rating: formatNumber(Number(value), locale),
      max: formatNumber(REVIEW_RATING_MAX, locale),
    }),
  }));

  const employeeError = errors.employeeId?.message;
  const cycleNameError = errors.cycleName?.message;
  const periodStartError = errors.periodStart?.message;
  const periodEndError = errors.periodEnd?.message;
  const ratingError = errors.overallRating?.message;
  const strengthsError = errors.strengths?.message;
  const areasImprovementError = errors.areasForImprovement?.message;
  const commentsError = errors.comments?.message;

  const periodStartHint = t("reviewForm.periodHint");

  return (
    <>
      <SheetHeader>
        <SheetTitle>
          {isEdit ? t("reviewForm.editTitle") : t("reviewForm.createTitle")}
        </SheetTitle>
        <SheetDescription>
          {isEdit
            ? t("reviewForm.editDescription", {
                name: review?.employee.fullName ?? "",
              })
            : t("reviewForm.createDescription")}
        </SheetDescription>
      </SheetHeader>
      <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          {saveError ? (
            <Alert tone="danger">
              <AlertTitle>{t("reviewForm.saveErrorTitle")}</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          ) : null}
          {lookupError ? (
            <Alert tone="warning">
              <AlertDescription>{t("reviewForm.lookupError")}</AlertDescription>
            </Alert>
          ) : null}
          {lookupRestricted ? (
            <Alert tone="warning">
              <AlertDescription>{t("reviewForm.employeeLookupRestricted")}</AlertDescription>
            </Alert>
          ) : null}

          <FormSection title={t("reviewForm.sectionEmployee")}>
            <div className="grid gap-4 sm:grid-cols-2">
              {isEdit && review ? (
                <FormField
                  htmlFor="review-employee"
                  label={t("reviewForm.employeeLabel")}
                  hint={t("reviewForm.employeeLockedHint")}
                >
                  <Input
                    id="review-employee"
                    value={review.employee.fullName}
                    readOnly
                  />
                  <input type="hidden" {...register("employeeId")} />
                </FormField>
              ) : useManualEmployeeInput ? (
                <FormField
                  htmlFor="review-employee"
                  label={t("reviewForm.employeeLabel")}
                  required
                  error={employeeError}
                  hint={t("reviewForm.employeeHint")}
                >
                  <Input
                    id="review-employee"
                    autoComplete="off"
                    placeholder={t("reviewForm.employeePlaceholder")}
                    disabled={isPending}
                    aria-invalid={employeeError ? true : undefined}
                    aria-describedby={fieldDescribedBy(
                      "review-employee",
                      employeeError,
                      t("reviewForm.employeeHint"),
                    )}
                    {...register("employeeId")}
                  />
                </FormField>
              ) : (
                <SelectField
                  control={control}
                  name="employeeId"
                  id="review-employee"
                  label={t("reviewForm.employeeLabel")}
                  required
                  error={employeeError}
                  hint={
                    lookupEmpty
                      ? t("reviewForm.employeeLookupEmpty")
                      : t("reviewForm.employeeHint")
                  }
                  placeholder={t("reviewForm.employeePlaceholder")}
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
                htmlFor="review-cycle-name"
                label={t("reviewForm.cycleNameLabel")}
                required
                error={cycleNameError}
              >
                <Input
                  id="review-cycle-name"
                  autoComplete="off"
                  placeholder={t("reviewForm.cycleNamePlaceholder")}
                  maxLength={REVIEW_CYCLE_NAME_MAX_LENGTH}
                  disabled={isPending}
                  aria-invalid={cycleNameError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "review-cycle-name",
                    cycleNameError,
                  )}
                  {...register("cycleName")}
                />
              </FormField>
            </div>
          </FormSection>

          <FormSection title={t("reviewForm.sectionPeriod")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="review-period-start"
                label={t("reviewForm.periodStartLabel")}
                required
                error={periodStartError}
                hint={periodStartHint}
              >
                <Input
                  id="review-period-start"
                  type="date"
                  disabled={isPending}
                  aria-invalid={periodStartError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "review-period-start",
                    periodStartError,
                    periodStartHint,
                  )}
                  {...register("periodStart")}
                />
              </FormField>
              <FormField
                htmlFor="review-period-end"
                label={t("reviewForm.periodEndLabel")}
                required
                error={periodEndError}
              >
                <Input
                  id="review-period-end"
                  type="date"
                  disabled={isPending}
                  aria-invalid={periodEndError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "review-period-end",
                    periodEndError,
                  )}
                  {...register("periodEnd")}
                />
              </FormField>
            </div>
          </FormSection>

          <FormSection title={t("reviewForm.sectionRating")}>
            <SelectField
              control={control}
              name="overallRating"
              id="review-rating"
              label={t("reviewForm.ratingLabel")}
              error={ratingError}
              options={ratingOptions}
              emptyOptionLabel={t("reviewForm.ratingUnset")}
              disabled={isPending}
            />
          </FormSection>

          <FormSection title={t("reviewForm.sectionFeedback")}>
            <FormField
              htmlFor="review-strengths"
              label={t("reviewForm.strengthsLabel")}
              error={strengthsError}
            >
              <Textarea
                id="review-strengths"
                placeholder={t("reviewForm.strengthsPlaceholder")}
                rows={4}
                maxLength={REVIEW_TEXT_MAX_LENGTH}
                disabled={isPending}
                aria-invalid={strengthsError ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "review-strengths",
                  strengthsError,
                )}
                {...register("strengths")}
              />
            </FormField>
            <FormField
              htmlFor="review-areas-improvement"
              label={t("reviewForm.areasForImprovementLabel")}
              error={areasImprovementError}
            >
              <Textarea
                id="review-areas-improvement"
                placeholder={t("reviewForm.areasForImprovementPlaceholder")}
                rows={4}
                maxLength={REVIEW_TEXT_MAX_LENGTH}
                disabled={isPending}
                aria-invalid={areasImprovementError ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "review-areas-improvement",
                  areasImprovementError,
                )}
                {...register("areasForImprovement")}
              />
            </FormField>
            <FormField
              htmlFor="review-comments"
              label={t("reviewForm.commentsLabel")}
              error={commentsError}
            >
              <Textarea
                id="review-comments"
                placeholder={t("reviewForm.commentsPlaceholder")}
                rows={4}
                maxLength={REVIEW_TEXT_MAX_LENGTH}
                disabled={isPending}
                aria-invalid={commentsError ? true : undefined}
                aria-describedby={fieldDescribedBy("review-comments", commentsError)}
                {...register("comments")}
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
              ? t("reviewForm.saving")
              : isEdit
                ? t("reviewForm.submitEdit")
                : t("reviewForm.submitCreate")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface ReviewFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  review?: PerformanceReview | null;
  onSaved?: (review: PerformanceReview) => void;
}

export function ReviewFormSheet({
  open,
  onOpenChange,
  review,
  onSaved,
}: ReviewFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-2xl">
        {open ? (
          <ReviewForm
            key={review?.id ?? "create"}
            review={review}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
