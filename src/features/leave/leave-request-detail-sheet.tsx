"use client";

import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  Loader2,
  X,
  XCircle,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/input";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ErrorState } from "@/components/shared/error-state";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import {
  approveLeaveRequest,
  getLeaveRequest,
  rejectLeaveRequest,
} from "@/lib/api/leave";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatDate, formatDateOnly, formatNumber } from "@/lib/utils/format";
import type { LeaveRequest } from "@/types/api";
import {
  LEAVE_REVIEW_NOTE_MAX_LENGTH,
  LEAVE_STEP_STATE_BADGE,
  LEAVE_STEP_STATE_KEYS,
  WORKFLOW_ROLE_KEYS,
  type LeaveWorkflowStepState,
} from "./leave-config";
import { resolveLeaveError } from "./leave-errors";
import { createReviewLeaveSchema, type ReviewLeaveFormValues } from "./leave-schemas";
import { LeaveStatusBadge } from "./leave-status-badge";
import {
  EMPTY_REVIEW_LEAVE_FORM_VALUES,
  getLeaveMutationInvalidationKeys,
  getLeaveWorkflowStepState,
  isUserEligibleReviewer,
  reviewLeaveFormValuesToInput,
} from "./leave-utils";

const WORKFLOW_STEP_ICON: Record<
  LeaveWorkflowStepState,
  typeof CheckCircle2
> = {
  approved: CheckCircle2,
  current: Clock3,
  rejected: XCircle,
  upcoming: Circle,
};

const WORKFLOW_STEP_TONE: Record<LeaveWorkflowStepState, string> = {
  approved: "text-success-strong",
  current: "text-warning-strong",
  rejected: "text-danger-strong",
  upcoming: "text-muted-foreground",
};

function DetailField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium leading-relaxed text-foreground">{children}</dd>
    </div>
  );
}

function LeaveReviewForm({
  request,
  canApprove,
}: {
  request: LeaveRequest;
  canApprove: boolean;
}) {
  const t = useTranslations("leave");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [reviewError, setReviewError] = useState<string | null>(null);

  const schema = useMemo(() => createReviewLeaveSchema(t), [t]);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReviewLeaveFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: EMPTY_REVIEW_LEAVE_FORM_VALUES,
  });

  const mutation = useMutation({
    mutationFn: (variables: { mode: "approve" | "reject"; values: ReviewLeaveFormValues }) =>
      variables.mode === "approve"
        ? approveLeaveRequest(request.id, reviewLeaveFormValuesToInput(variables.values))
        : rejectLeaveRequest(request.id, reviewLeaveFormValuesToInput(variables.values)),
    onSuccess: async (_, variables) => {
      setReviewError(null);
      await Promise.all(
        getLeaveMutationInvalidationKeys().map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      toast.success(
        variables.mode === "approve"
          ? t("detail.review.approved")
          : t("detail.review.rejected"),
      );
      reset(EMPTY_REVIEW_LEAVE_FORM_VALUES);
    },
    onError: (error) => {
      setReviewError(resolveLeaveError(error, t, locale));
    },
  });

  const canReview = isUserEligibleReviewer(request, user, canApprove);
  if (!canReview) {
    return null;
  }

  const isPending = mutation.isPending || isSubmitting;
  const activeMode = mutation.isPending ? mutation.variables?.mode ?? null : null;
  const noteError = errors.note?.message;
  const noteHint = t("detail.review.noteHint", { max: LEAVE_REVIEW_NOTE_MAX_LENGTH });

  const submitApprove = handleSubmit((values) => {
    setReviewError(null);
    mutation.mutate({ mode: "approve", values });
  });
  const submitReject = handleSubmit((values) => {
    setReviewError(null);
    mutation.mutate({ mode: "reject", values });
  });

  return (
    <section
      aria-labelledby="leave-review-title"
      className="space-y-3 rounded-lg border border-border bg-surface-secondary/30 p-4"
    >
      <div>
        <h3
          id="leave-review-title"
          className="font-display text-sm font-semibold text-foreground"
        >
          {t("detail.review.title")}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {t("detail.review.description")}
        </p>
      </div>

      {reviewError ? (
        <Alert tone="danger">
          <AlertTitle>{t("detail.review.errorTitle")}</AlertTitle>
          <AlertDescription>{reviewError}</AlertDescription>
        </Alert>
      ) : null}

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submitApprove();
        }}
        className="space-y-4"
      >
        <FormField
          htmlFor="leave-review-note"
          label={t("detail.review.noteLabel")}
          error={noteError}
          hint={noteHint}
        >
          <Textarea
            id="leave-review-note"
            rows={3}
            placeholder={t("detail.review.notePlaceholder")}
            maxLength={LEAVE_REVIEW_NOTE_MAX_LENGTH}
            disabled={isPending}
            aria-invalid={noteError ? true : undefined}
            aria-describedby={fieldDescribedBy("leave-review-note", noteError, noteHint)}
            {...register("note")}
          />
        </FormField>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="destructive"
            onClick={() => void submitReject()}
            disabled={isPending}
            aria-busy={activeMode === "reject" || undefined}
          >
            {activeMode === "reject" ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <X aria-hidden="true" />
            )}
            {activeMode === "reject"
              ? t("detail.review.rejecting")
              : t("detail.review.reject")}
          </Button>
          <Button type="submit" disabled={isPending} aria-busy={activeMode === "approve" || undefined}>
            {activeMode === "approve" ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Check aria-hidden="true" />
            )}
            {activeMode === "approve"
              ? t("detail.review.approving")
              : t("detail.review.approve")}
          </Button>
        </div>
      </form>
    </section>
  );
}

function LeaveRequestDetailContent({ request }: { request: LeaveRequest }) {
  const t = useTranslations("leave");
  const locale = useLocale();
  const { can } = useAuth();
  const canApprove = can(PERMISSIONS.LEAVE_APPROVE);

  const steps = request.workflow?.steps ?? [];
  const hasWorkflow = steps.length > 0;
  const days = formatNumber(request.totalDays, locale);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-display text-base font-semibold text-foreground">
              {request.employee.fullName}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {request.employee.employeeCode}
            </p>
          </div>
          <LeaveStatusBadge status={request.status} />
        </div>

        <dl className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
          <DetailField label={t("detail.fields.leaveType")}>
            <span className="flex flex-wrap items-center gap-2">
              <span>{request.leaveType.name}</span>
              <Badge variant="outline">{request.leaveType.code}</Badge>
            </span>
          </DetailField>
          <DetailField label={t("detail.fields.dates")}>
            <span className="tabular-nums">
              {t("columns.range", {
                start: formatDateOnly(request.startDate, locale),
                end: formatDateOnly(request.endDate, locale),
              })}
            </span>
          </DetailField>
          <DetailField label={t("detail.fields.totalDays")}>
            <span className="tabular-nums">
              {t("detail.fields.daysValue", { days })}
            </span>
          </DetailField>
          <DetailField label={t("detail.fields.department")}>
            {request.employee.department?.name ?? t("detail.fields.noDepartment")}
          </DetailField>
          <DetailField label={t("detail.fields.employeeCode")}>
            <span className="tabular-nums">{request.employee.employeeCode}</span>
          </DetailField>
          <DetailField label={t("detail.fields.submitted")}>
            <span className="tabular-nums">{formatDate(request.createdAt, locale)}</span>
          </DetailField>
          {request.reviewedBy ? (
            <DetailField label={t("detail.fields.reviewedBy")}>
              {request.reviewedBy.name}
            </DetailField>
          ) : null}
          {request.reviewedAt ? (
            <DetailField label={t("detail.fields.reviewedAt")}>
              <span className="tabular-nums">{formatDate(request.reviewedAt, locale)}</span>
            </DetailField>
          ) : null}
          {request.reviewNote ? (
            <div className="sm:col-span-2">
              <DetailField label={t("detail.fields.reviewNote")}>
                <span className="font-normal text-muted-foreground">{request.reviewNote}</span>
              </DetailField>
            </div>
          ) : null}
        </dl>
      </div>

      <section aria-labelledby="leave-reason-title" className="space-y-2">
        <h3
          id="leave-reason-title"
          className="font-display text-sm font-semibold text-foreground"
        >
          {t("detail.fields.reason")}
        </h3>
        <p className="rounded-lg border border-border bg-card p-4 text-sm leading-relaxed text-muted-foreground">
          {request.reason?.trim() || t("detail.fields.noReason")}
        </p>
      </section>

      <section aria-labelledby="leave-workflow-title" className="space-y-3">
        <div>
          <h3
            id="leave-workflow-title"
            className="font-display text-sm font-semibold text-foreground"
          >
            {t("detail.workflow.title")}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {t("detail.workflow.description")}
          </p>
        </div>

        {hasWorkflow && request.workflow ? (
          <div className="rounded-lg border border-border bg-surface-secondary/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-foreground">
                {request.workflow.name}
              </p>
              {!request.workflow.isActive ? (
                <Badge variant="muted">{t("detail.workflow.inactive")}</Badge>
              ) : null}
            </div>
            <ol className="mt-4 space-y-3">
              {steps.map((step, index) => {
                const state = getLeaveWorkflowStepState(request, index);
                const Icon = WORKFLOW_STEP_ICON[state];
                const roleLabel = t(WORKFLOW_ROLE_KEYS[step.role]);
                const stepName = step.name?.trim();
                const stepLabel = t("detail.workflow.step", {
                  number: formatNumber(index + 1, locale),
                });
                return (
                  <li key={`${step.role}-${index}`} className="flex items-start gap-3">
                    <Icon
                      className={`mt-0.5 size-4 shrink-0 ${WORKFLOW_STEP_TONE[state]}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">
                        {stepName || roleLabel}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {stepName ? `${stepLabel} · ${roleLabel}` : stepLabel}
                      </p>
                    </div>
                    <Badge variant={LEAVE_STEP_STATE_BADGE[state]}>
                      {t(LEAVE_STEP_STATE_KEYS[state])}
                    </Badge>
                  </li>
                );
              })}
            </ol>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-border p-4">
            <p className="text-sm font-medium text-foreground">
              {t("detail.workflow.noneTitle")}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {t("detail.workflow.noneDescription")}
            </p>
          </div>
        )}
      </section>

      <LeaveReviewForm
        key={`${request.id}-${request.status}-${request.currentStep}`}
        request={request}
        canApprove={canApprove}
      />
    </div>
  );
}

interface LeaveRequestDetailSheetProps {
  requestId: string | null;
  onOpenChange: (open: boolean) => void;
}

export function LeaveRequestDetailSheet({
  requestId,
  onOpenChange,
}: LeaveRequestDetailSheetProps) {
  const t = useTranslations("leave");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const requestQuery = useQuery({
    queryKey: queryKeys.leave.request(requestId ?? ""),
    queryFn: () => getLeaveRequest(requestId ?? ""),
    enabled: requestId !== null,
    retry: false,
    staleTime: 15_000,
  });

  const request = requestQuery.data;

  return (
    <Sheet open={requestId !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{t("detail.title")}</SheetTitle>
          <SheetDescription>{t("detail.description")}</SheetDescription>
        </SheetHeader>
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          {requestId === null ? null : requestQuery.isLoading ? (
            <div role="status" aria-live="polite" className="space-y-4">
              <span className="sr-only">{t("detail.loading")}</span>
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-2">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-40 w-full rounded-lg" />
              <Skeleton className="h-20 w-full rounded-lg" />
              <Skeleton className="h-32 w-full rounded-lg" />
            </div>
          ) : requestQuery.isError ? (
            <ErrorState
              compact
              title={t("detail.errorTitle")}
              description={resolveLeaveError(requestQuery.error, t, locale)}
              onRetry={() => void requestQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          ) : request ? (
            <LeaveRequestDetailContent request={request} />
          ) : null}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
