"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
import { getEmployees } from "@/lib/api/employees";
import {
  createFeedback,
  getReviews,
  updateFeedback,
} from "@/lib/api/performance";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import type { Feedback } from "@/types/api";
import {
  FEEDBACK_CONTENT_MAX_LENGTH,
  FEEDBACK_TYPE_KEYS,
  FEEDBACK_TYPE_VALUES,
  PERFORMANCE_LOOKUP_PAGE_SIZE,
  REVIEW_EMPLOYEE_OPTIONS_QUERY,
  REVIEW_STATUS_KEYS,
} from "./performance-config";
import { resolvePerformanceError } from "./performance-errors";
import { createFeedbackFormSchema, type FeedbackFormValues } from "./feedback-schemas";
import {
  defaultFeedbackFormValues,
  feedbackFormValuesToCreateInput,
  feedbackFormValuesToUpdateInput,
  feedbackToFormValues,
  getFeedbackInvalidationKeys,
} from "./feedback-utils";

const UNSET_VALUE = "__unset__";

interface SelectOption {
  value: string;
  label: string;
}

interface SelectFieldProps {
  control: Control<FeedbackFormValues>;
  name: "employeeId" | "type" | "reviewId";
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

interface FeedbackFormProps {
  feedback?: Feedback | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (feedback: Feedback) => void;
}

function FeedbackForm({ feedback, onOpenChange, onSaved }: FeedbackFormProps) {
  const t = useTranslations("performance");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const { can, user } = useAuth();
  const { overview, hasFeature, isLoading: subscriptionLoading } = useSubscription();
  const [saveError, setSaveError] = useState<string | null>(null);

  const isEdit = Boolean(feedback);
  const defaultValues = useMemo(
    () => (feedback ? feedbackToFormValues(feedback) : defaultFeedbackFormValues()),
    [feedback],
  );
  const schema = useMemo(() => createFeedbackFormSchema(t), [t]);

  const canReadEmployees = can(PERMISSIONS.EMPLOYEE_READ);
  const canReadReviews = can(PERMISSIONS.PERFORMANCE_READ);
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
    if (isEdit && feedback) {
      return [{ value: feedback.employeeId, label: feedback.employee.fullName }];
    }
    if (canReadEmployees) {
      return (employeesQuery.data?.data ?? []).map((employee) => ({
        value: employee.id,
        label:
          user?.employeeId === employee.id
            ? t("feedbackForm.employeeSelfOption", { name: employee.fullName })
            : employee.fullName,
      }));
    }
    if (selfEmployeeId && user) {
      return [
        {
          value: selfEmployeeId,
          label: t("feedbackForm.employeeSelfOption", { name: user.name }),
        },
      ];
    }
    return [];
  }, [
    canReadEmployees,
    employeesQuery.data?.data,
    feedback,
    isEdit,
    selfEmployeeId,
    t,
    user,
  ]);

  const typeOptions = useMemo<SelectOption[]>(
    () =>
      FEEDBACK_TYPE_VALUES.map((value) => ({
        value,
        label: t(FEEDBACK_TYPE_KEYS[value]),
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
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FeedbackFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues,
  });

  const watchedEmployeeId = useWatch({ control, name: "employeeId" });
  const selectedEmployeeId = watchedEmployeeId.trim();
  const previousEmployeeId = useRef(selectedEmployeeId);

  const canLoadReviews =
    !isEdit &&
    canReadReviews &&
    !subscriptionLoading &&
    featureAllowed &&
    selectedEmployeeId.length > 0;

  const reviewQueryParams = useMemo(
    () => ({
      page: 1,
      limit: PERFORMANCE_LOOKUP_PAGE_SIZE,
      employeeId: selectedEmployeeId,
      sortBy: "createdAt" as const,
      sortOrder: "desc" as const,
    }),
    [selectedEmployeeId],
  );

  const reviewsQuery = useQuery({
    queryKey: queryKeys.performance.reviews(reviewQueryParams),
    queryFn: () => getReviews(reviewQueryParams),
    enabled: canLoadReviews,
    retry: false,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!isEdit && previousEmployeeId.current !== selectedEmployeeId) {
      previousEmployeeId.current = selectedEmployeeId;
      setValue("reviewId", "");
    }
  }, [isEdit, selectedEmployeeId, setValue]);

  const reviewOptions = useMemo<SelectOption[]>(
    () =>
      (reviewsQuery.data?.data ?? []).map((review) => ({
        value: review.id,
        label: `${review.cycleName} · ${t(REVIEW_STATUS_KEYS[review.status])}`,
      })),
    [reviewsQuery.data?.data, t],
  );

  const reviewLookupError = canLoadReviews && reviewsQuery.isError;
  const reviewLookupEmpty =
    canLoadReviews &&
    reviewsQuery.isSuccess &&
    reviewOptions.length === 0;
  const useManualReviewInput = !isEdit && !canReadReviews;

  const mutation = useMutation({
    mutationFn: (values: FeedbackFormValues) =>
      feedback
        ? updateFeedback(feedback.id, feedbackFormValuesToUpdateInput(values))
        : createFeedback(feedbackFormValuesToCreateInput(values)),
    onSuccess: async (saved) => {
      setSaveError(null);
      const keys = getFeedbackInvalidationKeys({ feedbackId: saved.id });
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(isEdit ? t("feedbackForm.updated") : t("feedbackForm.created"));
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
  const reviewError = errors.reviewId?.message;
  const typeError = errors.type?.message;
  const contentError = errors.content?.message;
  const reviewHint = t("feedbackForm.reviewHint");

  return (
    <>
      <SheetHeader>
        <SheetTitle>
          {isEdit ? t("feedbackForm.editTitle") : t("feedbackForm.createTitle")}
        </SheetTitle>
        <SheetDescription>
          {isEdit
            ? t("feedbackForm.editDescription", {
                name: feedback?.employee.fullName ?? "",
              })
            : t("feedbackForm.createDescription")}
        </SheetDescription>
      </SheetHeader>
      <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          {saveError ? (
            <Alert tone="danger">
              <AlertTitle>{t("feedbackForm.saveErrorTitle")}</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          ) : null}
          {lookupError ? (
            <Alert tone="warning">
              <AlertDescription>{t("feedbackForm.lookupError")}</AlertDescription>
            </Alert>
          ) : null}
          {lookupRestricted ? (
            <Alert tone="warning">
              <AlertDescription>
                {t("feedbackForm.employeeLookupRestricted")}
              </AlertDescription>
            </Alert>
          ) : null}
          {reviewLookupError ? (
            <Alert tone="warning">
              <AlertDescription>{t("feedbackForm.reviewLookupError")}</AlertDescription>
            </Alert>
          ) : null}

          <FormSection title={t("feedbackForm.sectionEmployee")}>
            <div className="grid gap-4 sm:grid-cols-2">
              {isEdit && feedback ? (
                <FormField
                  htmlFor="feedback-employee"
                  label={t("feedbackForm.employeeLabel")}
                  hint={t("feedbackForm.employeeLockedHint")}
                >
                  <Input
                    id="feedback-employee"
                    value={feedback.employee.fullName}
                    readOnly
                  />
                  <input type="hidden" {...register("employeeId")} />
                </FormField>
              ) : useManualEmployeeInput ? (
                <FormField
                  htmlFor="feedback-employee"
                  label={t("feedbackForm.employeeLabel")}
                  required
                  error={employeeError}
                  hint={t("feedbackForm.employeeHint")}
                >
                  <Input
                    id="feedback-employee"
                    autoComplete="off"
                    placeholder={t("feedbackForm.employeePlaceholder")}
                    disabled={isPending}
                    aria-invalid={employeeError ? true : undefined}
                    aria-describedby={fieldDescribedBy(
                      "feedback-employee",
                      employeeError,
                      t("feedbackForm.employeeHint"),
                    )}
                    {...register("employeeId")}
                  />
                </FormField>
              ) : (
                <SelectField
                  control={control}
                  name="employeeId"
                  id="feedback-employee"
                  label={t("feedbackForm.employeeLabel")}
                  required
                  error={employeeError}
                  hint={
                    lookupEmpty
                      ? t("feedbackForm.employeeLookupEmpty")
                      : t("feedbackForm.employeeHint")
                  }
                  placeholder={t("feedbackForm.employeePlaceholder")}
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
              <SelectField
                control={control}
                name="type"
                id="feedback-type"
                label={t("feedbackForm.typeLabel")}
                error={typeError}
                options={typeOptions}
                disabled={isPending}
              />
            </div>

            {isEdit && feedback ? (
              <FormField
                htmlFor="feedback-review"
                label={t("feedbackForm.reviewLabel")}
                hint={t("feedbackForm.reviewLockedHint")}
              >
                <Input
                  id="feedback-review"
                  value={
                    feedback.review?.cycleName ?? t("feedbackForm.reviewNotLinked")
                  }
                  readOnly
                />
                <input type="hidden" {...register("reviewId")} />
              </FormField>
            ) : useManualReviewInput ? (
              <FormField
                htmlFor="feedback-review"
                label={t("feedbackForm.reviewLabel")}
                error={reviewError}
                hint={reviewHint}
              >
                <Input
                  id="feedback-review"
                  autoComplete="off"
                  placeholder={t("feedbackForm.reviewPlaceholder")}
                  disabled={isPending}
                  aria-invalid={reviewError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "feedback-review",
                    reviewError,
                    reviewHint,
                  )}
                  {...register("reviewId")}
                />
              </FormField>
            ) : (
              <SelectField
                control={control}
                name="reviewId"
                id="feedback-review"
                label={t("feedbackForm.reviewLabel")}
                error={reviewError}
                hint={
                  reviewLookupEmpty
                    ? t("feedbackForm.reviewLookupEmpty")
                    : reviewHint
                }
                placeholder={t("feedbackForm.reviewPlaceholder")}
                options={reviewOptions}
                emptyOptionLabel={t("feedbackForm.reviewUnset")}
                disabled={
                  isPending ||
                  selectedEmployeeId === "" ||
                  !canReadReviews ||
                  reviewsQuery.isLoading ||
                  reviewsQuery.isError
                }
              />
            )}
          </FormSection>

          <FormSection title={t("feedbackForm.sectionContent")}>
            <FormField
              htmlFor="feedback-content"
              label={t("feedbackForm.contentLabel")}
              required
              error={contentError}
            >
              <Textarea
                id="feedback-content"
                placeholder={t("feedbackForm.contentPlaceholder")}
                rows={5}
                maxLength={FEEDBACK_CONTENT_MAX_LENGTH}
                disabled={isPending}
                aria-invalid={contentError ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "feedback-content",
                  contentError,
                )}
                {...register("content")}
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
              ? t("feedbackForm.saving")
              : isEdit
                ? t("feedbackForm.submitEdit")
                : t("feedbackForm.submitCreate")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface FeedbackFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  feedback?: Feedback | null;
  onSaved?: (feedback: Feedback) => void;
}

export function FeedbackFormSheet({
  open,
  onOpenChange,
  feedback,
  onSaved,
}: FeedbackFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-2xl">
        {open ? (
          <FeedbackForm
            key={feedback?.id ?? "create"}
            feedback={feedback}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
