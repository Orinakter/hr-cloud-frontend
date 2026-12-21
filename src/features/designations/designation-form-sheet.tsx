"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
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
import { createDesignation, updateDesignation } from "@/lib/api/departments";
import { queryKeys } from "@/lib/queries/keys";
import type { Designation } from "@/types/api";
import { resolveDesignationError } from "./designation-errors";
import {
  createDesignationSchema,
  type DesignationFormValues,
} from "./designation-schemas";
import {
  designationToFormValues,
  formValuesToDesignationInput,
  formValuesToUpdateDesignationInput,
} from "./designation-utils";

interface DesignationFormProps {
  designation?: Designation | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (designation: Designation) => void;
}

function DesignationForm({ designation, onOpenChange, onSaved }: DesignationFormProps) {
  const t = useTranslations("designations");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);

  const isEdit = Boolean(designation);
  const schema = useMemo(() => createDesignationSchema(t), [t]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DesignationFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: designationToFormValues(designation),
  });

  const mutation = useMutation({
    mutationFn: (values: DesignationFormValues) =>
      designation
        ? updateDesignation(
            designation.id,
            formValuesToUpdateDesignationInput(values),
          )
        : createDesignation(formValuesToDesignationInput(values)),
    onSuccess: async (saved) => {
      setSaveError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.designations.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.employees.all }),
      ]);
      toast.success(isEdit ? t("form.updated") : t("form.created"));
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolveDesignationError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const onSubmit = handleSubmit((values) => {
    setSaveError(null);
    mutation.mutate(values);
  });

  const titleError = errors.title?.message;
  const levelError = errors.level?.message;
  const descriptionError = errors.description?.message;

  return (
    <>
      <SheetHeader>
        <SheetTitle>
          {isEdit ? t("form.editTitle") : t("form.createTitle")}
        </SheetTitle>
        <SheetDescription>
          {isEdit
            ? t("form.editDescription", { name: designation?.title ?? "" })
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
            htmlFor="designation-title"
            label={t("form.titleLabel")}
            required
            error={titleError}
          >
            <Input
              id="designation-title"
              autoComplete="off"
              placeholder={t("form.titlePlaceholder")}
              disabled={isPending}
              aria-invalid={titleError ? true : undefined}
              aria-describedby={fieldDescribedBy("designation-title", titleError)}
              {...register("title")}
            />
          </FormField>

          <FormField
            htmlFor="designation-level"
            label={t("form.levelLabel")}
            error={levelError}
            hint={t("form.levelHint")}
          >
            <Input
              id="designation-level"
              autoComplete="off"
              placeholder={t("form.levelPlaceholder")}
              disabled={isPending}
              aria-invalid={levelError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "designation-level",
                levelError,
                t("form.levelHint"),
              )}
              {...register("level")}
            />
          </FormField>

          <FormField
            htmlFor="designation-description"
            label={t("form.descriptionLabel")}
            error={descriptionError}
          >
            <Textarea
              id="designation-description"
              placeholder={t("form.descriptionPlaceholder")}
              rows={4}
              disabled={isPending}
              aria-invalid={descriptionError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "designation-description",
                descriptionError,
              )}
              {...register("description")}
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

interface DesignationFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  designation?: Designation | null;
  onSaved?: (designation: Designation) => void;
}

export function DesignationFormSheet({
  open,
  onOpenChange,
  designation,
  onSaved,
}: DesignationFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {open ? (
          <DesignationForm
            key={designation?.id ?? "create"}
            designation={designation}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
