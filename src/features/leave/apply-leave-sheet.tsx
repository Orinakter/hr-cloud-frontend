"use client";

import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Send } from "lucide-react";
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
import { applyLeave, getLeaveTypes } from "@/lib/api/leave";
import { queryKeys } from "@/lib/queries/keys";
import type { LeaveType } from "@/types/api";
import { LEAVE_REASON_MAX_LENGTH } from "./leave-config";
import { resolveLeaveError } from "./leave-errors";
import { createApplyLeaveSchema, type ApplyLeaveFormValues } from "./leave-schemas";
import {
  EMPTY_APPLY_LEAVE_FORM_VALUES,
  LEAVE_ACTIVE_TYPE_OPTIONS_QUERY,
  applyLeaveFormValuesToInput,
  getLeaveMutationInvalidationKeys,
} from "./leave-utils";

interface ApplyLeaveFormProps {
  onOpenChange: (open: boolean) => void;
  onApplied?: () => void;
}

function ApplyLeaveForm({ onOpenChange, onApplied }: ApplyLeaveFormProps) {
  const t = useTranslations("leave");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [applyError, setApplyError] = useState<string | null>(null);

  const leaveTypesQuery = useQuery({
    queryKey: queryKeys.leave.types(LEAVE_ACTIVE_TYPE_OPTIONS_QUERY),
    queryFn: () => getLeaveTypes({ ...LEAVE_ACTIVE_TYPE_OPTIONS_QUERY }),
    retry: false,
    staleTime: 60_000,
  });

  const schema = useMemo(() => createApplyLeaveSchema(t), [t]);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ApplyLeaveFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: EMPTY_APPLY_LEAVE_FORM_VALUES,
  });

  const startDate = useWatch({ control, name: "startDate" });

  const mutation = useMutation({
    mutationFn: (values: ApplyLeaveFormValues) =>
      applyLeave(applyLeaveFormValuesToInput(values)),
    onSuccess: async () => {
      setApplyError(null);
      await Promise.all(
        getLeaveMutationInvalidationKeys().map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      toast.success(t("apply.success"));
      onApplied?.();
      onOpenChange(false);
    },
    onError: (error) => {
      setApplyError(resolveLeaveError(error, t, locale));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const leaveTypes: LeaveType[] = leaveTypesQuery.data?.data ?? [];
  const onSubmit = handleSubmit((values) => {
    setApplyError(null);
    mutation.mutate(values);
  });

  const leaveTypeError = errors.leaveTypeId?.message;
  const startDateError = errors.startDate?.message;
  const endDateError = errors.endDate?.message;
  const reasonError = errors.reason?.message;
  const reasonHint = t("apply.reasonHint", { max: LEAVE_REASON_MAX_LENGTH });

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t("apply.title")}</SheetTitle>
        <SheetDescription>{t("apply.description")}</SheetDescription>
      </SheetHeader>
      <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          {applyError ? (
            <Alert tone="danger">
              <AlertTitle>{t("apply.errorTitle")}</AlertTitle>
              <AlertDescription>{applyError}</AlertDescription>
            </Alert>
          ) : null}

          {leaveTypesQuery.isError ? (
            <Alert tone="warning">
              <AlertTitle>{t("apply.leaveTypeLabel")}</AlertTitle>
              <AlertDescription>
                {resolveLeaveError(leaveTypesQuery.error, t, locale)}
              </AlertDescription>
            </Alert>
          ) : null}

          {leaveTypesQuery.isSuccess && leaveTypes.length === 0 ? (
            <Alert tone="warning">
              <AlertDescription>{t("apply.noTypes")}</AlertDescription>
            </Alert>
          ) : null}

          <FormField
            htmlFor="apply-leave-type"
            label={t("apply.leaveTypeLabel")}
            required
            error={leaveTypeError}
          >
            <Controller
              control={control}
              name="leaveTypeId"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isPending || leaveTypesQuery.isLoading}
                >
                  <SelectTrigger
                    id="apply-leave-type"
                    aria-label={t("apply.leaveTypeLabel")}
                    aria-invalid={leaveTypeError ? true : undefined}
                    aria-describedby={fieldDescribedBy("apply-leave-type", leaveTypeError)}
                  >
                    <SelectValue placeholder={t("apply.leaveTypePlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {leaveTypes.map((leaveType) => (
                      <SelectItem key={leaveType.id} value={leaveType.id}>
                        {leaveType.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              htmlFor="apply-start-date"
              label={t("apply.startDateLabel")}
              required
              error={startDateError}
            >
              <Input
                id="apply-start-date"
                type="date"
                disabled={isPending}
                aria-invalid={startDateError ? true : undefined}
                aria-describedby={fieldDescribedBy("apply-start-date", startDateError)}
                {...register("startDate")}
              />
            </FormField>

            <FormField
              htmlFor="apply-end-date"
              label={t("apply.endDateLabel")}
              required
              error={endDateError}
            >
              <Input
                id="apply-end-date"
                type="date"
                min={startDate || undefined}
                disabled={isPending}
                aria-invalid={endDateError ? true : undefined}
                aria-describedby={fieldDescribedBy("apply-end-date", endDateError)}
                {...register("endDate")}
              />
            </FormField>
          </div>

          <FormField
            htmlFor="apply-reason"
            label={t("apply.reasonLabel")}
            error={reasonError}
            hint={reasonHint}
          >
            <Textarea
              id="apply-reason"
              rows={4}
              placeholder={t("apply.reasonPlaceholder")}
              maxLength={LEAVE_REASON_MAX_LENGTH}
              disabled={isPending}
              aria-invalid={reasonError ? true : undefined}
              aria-describedby={fieldDescribedBy("apply-reason", reasonError, reasonHint)}
              {...register("reason")}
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
              <Send aria-hidden="true" />
            )}
            {isPending ? t("apply.submitting") : t("apply.submit")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface ApplyLeaveSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApplied?: () => void;
}

export function ApplyLeaveSheet({ open, onOpenChange, onApplied }: ApplyLeaveSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {open ? <ApplyLeaveForm onOpenChange={onOpenChange} onApplied={onApplied} /> : null}
      </SheetContent>
    </Sheet>
  );
}
