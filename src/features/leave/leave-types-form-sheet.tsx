"use client";

import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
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
import { createLeaveType, updateLeaveType } from "@/lib/api/leave";
import { queryKeys } from "@/lib/queries/keys";
import type { LeaveType } from "@/types/api";
import {
  LEAVE_TYPE_CODE_MAX_LENGTH,
  LEAVE_TYPE_DEFAULT_DAYS_MAX,
  LEAVE_TYPE_DEFAULT_DAYS_MIN,
  LEAVE_TYPE_DESCRIPTION_MAX_LENGTH,
  LEAVE_TYPE_NAME_MAX_LENGTH,
} from "./leave-types-config";
import { resolveLeaveTypeError } from "./leave-types-errors";
import { createLeaveTypeSchema, type LeaveTypeFormValues } from "./leave-types-schemas";
import {
  formValuesToLeaveTypeInput,
  formValuesToUpdateLeaveTypeInput,
  leaveTypeToFormValues,
} from "./leave-types-utils";

interface LeaveTypeFormProps {
  leaveType?: LeaveType | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (leaveType: LeaveType) => void;
}

function LeaveTypeForm({ leaveType, onOpenChange, onSaved }: LeaveTypeFormProps) {
  const t = useTranslations("leaveTypes");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);

  const isEdit = Boolean(leaveType);
  const schema = useMemo(() => createLeaveTypeSchema(t), [t]);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<LeaveTypeFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: leaveTypeToFormValues(leaveType),
  });

  const selectedIsPaid = useWatch({ control, name: "isPaid" });
  const selectedRequiresApproval = useWatch({ control, name: "requiresApproval" });
  const selectedIsActive = useWatch({ control, name: "isActive" });

  const mutation = useMutation({
    mutationFn: (values: LeaveTypeFormValues) =>
      leaveType
        ? updateLeaveType(leaveType.id, formValuesToUpdateLeaveTypeInput(values))
        : createLeaveType(formValuesToLeaveTypeInput(values)),
    onSuccess: async (saved) => {
      setSaveError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.leave.typesAll }),
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard }),
      ]);
      toast.success(isEdit ? t("form.updated") : t("form.created"));
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolveLeaveTypeError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const onSubmit = handleSubmit((values) => {
    setSaveError(null);
    mutation.mutate(values);
  });

  const nameError = errors.name?.message;
  const codeError = errors.code?.message;
  const defaultDaysError = errors.defaultAnnualDays?.message;
  const descriptionError = errors.description?.message;

  return (
    <>
      <SheetHeader>
        <SheetTitle>{isEdit ? t("form.editTitle") : t("form.createTitle")}</SheetTitle>
        <SheetDescription>
          {isEdit
            ? t("form.editDescription", { name: leaveType?.name ?? "" })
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
            htmlFor="leave-type-name"
            label={t("form.nameLabel")}
            required
            error={nameError}
          >
            <Input
              id="leave-type-name"
              autoComplete="off"
              placeholder={t("form.namePlaceholder")}
              maxLength={LEAVE_TYPE_NAME_MAX_LENGTH}
              disabled={isPending}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={fieldDescribedBy("leave-type-name", nameError)}
              {...register("name")}
            />
          </FormField>

          <FormField
            htmlFor="leave-type-code"
            label={t("form.codeLabel")}
            required
            error={codeError}
            hint={t("form.codeHint")}
          >
            <Input
              id="leave-type-code"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder={t("form.codePlaceholder")}
              maxLength={LEAVE_TYPE_CODE_MAX_LENGTH}
              className="uppercase"
              disabled={isPending}
              aria-invalid={codeError ? true : undefined}
              aria-describedby={fieldDescribedBy("leave-type-code", codeError, t("form.codeHint"))}
              {...register("code")}
            />
          </FormField>

          <FormField
            htmlFor="leave-type-default-days"
            label={t("form.defaultAnnualDaysLabel")}
            required
            error={defaultDaysError}
            hint={t("form.defaultAnnualDaysHint", { max: LEAVE_TYPE_DEFAULT_DAYS_MAX })}
          >
            <Input
              id="leave-type-default-days"
              type="number"
              min={LEAVE_TYPE_DEFAULT_DAYS_MIN}
              max={LEAVE_TYPE_DEFAULT_DAYS_MAX}
              step={0.01}
              inputMode="decimal"
              placeholder={t("form.defaultAnnualDaysPlaceholder")}
              disabled={isPending}
              aria-invalid={defaultDaysError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "leave-type-default-days",
                defaultDaysError,
                t("form.defaultAnnualDaysHint", { max: LEAVE_TYPE_DEFAULT_DAYS_MAX }),
              )}
              {...register("defaultAnnualDays")}
            />
          </FormField>

          <FormField
            htmlFor="leave-type-description"
            label={t("form.descriptionLabel")}
            error={descriptionError}
            hint={t("form.descriptionHint", { max: LEAVE_TYPE_DESCRIPTION_MAX_LENGTH })}
          >
            <Textarea
              id="leave-type-description"
              placeholder={t("form.descriptionPlaceholder")}
              rows={4}
              maxLength={LEAVE_TYPE_DESCRIPTION_MAX_LENGTH}
              disabled={isPending}
              aria-invalid={descriptionError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "leave-type-description",
                descriptionError,
                t("form.descriptionHint", { max: LEAVE_TYPE_DESCRIPTION_MAX_LENGTH }),
              )}
              {...register("description")}
            />
          </FormField>

          <FormField
            htmlFor="leave-type-paid"
            label={t("form.isPaidLabel")}
            hint={t("form.isPaidHint")}
          >
            <div className="flex items-center gap-3">
              <Controller
                control={control}
                name="isPaid"
                render={({ field }) => (
                  <Switch
                    id="leave-type-paid"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isPending}
                    aria-describedby={fieldDescribedBy(
                      "leave-type-paid",
                      undefined,
                      t("form.isPaidHint"),
                    )}
                  />
                )}
              />
              <span className="text-sm text-muted-foreground">
                {selectedIsPaid ? t("status.paid") : t("status.unpaid")}
              </span>
            </div>
          </FormField>

          <FormField
            htmlFor="leave-type-requires-approval"
            label={t("form.requiresApprovalLabel")}
            hint={t("form.requiresApprovalHint")}
          >
            <div className="flex items-center gap-3">
              <Controller
                control={control}
                name="requiresApproval"
                render={({ field }) => (
                  <Switch
                    id="leave-type-requires-approval"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isPending}
                    aria-describedby={fieldDescribedBy(
                      "leave-type-requires-approval",
                      undefined,
                      t("form.requiresApprovalHint"),
                    )}
                  />
                )}
              />
              <span className="text-sm text-muted-foreground">
                {selectedRequiresApproval ? t("status.approvalRequired") : t("status.noApproval")}
              </span>
            </div>
          </FormField>

          <FormField
            htmlFor="leave-type-active"
            label={t("form.isActiveLabel")}
            hint={t("form.isActiveHint")}
          >
            <div className="flex items-center gap-3">
              <Controller
                control={control}
                name="isActive"
                render={({ field }) => (
                  <Switch
                    id="leave-type-active"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isPending}
                    aria-describedby={fieldDescribedBy(
                      "leave-type-active",
                      undefined,
                      t("form.isActiveHint"),
                    )}
                  />
                )}
              />
              <span className="text-sm text-muted-foreground">
                {selectedIsActive ? t("status.active") : t("status.inactive")}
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

interface LeaveTypeFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leaveType?: LeaveType | null;
  onSaved?: (leaveType: LeaveType) => void;
}

export function LeaveTypeFormSheet({
  open,
  onOpenChange,
  leaveType,
  onSaved,
}: LeaveTypeFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {open ? (
          <LeaveTypeForm
            key={leaveType?.id ?? "create"}
            leaveType={leaveType}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
