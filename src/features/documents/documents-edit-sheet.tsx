"use client";

import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { updateDocument } from "@/lib/api/documents";
import type { DocumentRecord, UpdateDocumentInput } from "@/types/api";
import { DOCUMENT_CATEGORY_VALUES } from "./documents-config";
import { resolveDocumentError } from "./documents-errors";
import {
  createDocumentEditSchema,
  type DocumentEditFormValues,
} from "./documents-schemas";
import {
  documentEditFormValuesToInput,
  documentToEditFormValues,
  getCategoryLabel,
  getDocumentInvalidationKeys,
} from "./documents-utils";

interface EditFormProps {
  document: DocumentRecord;
  onOpenChange: (open: boolean) => void;
  onUpdated?: (document: DocumentRecord) => void;
}

function EditForm({ document, onOpenChange, onUpdated }: EditFormProps) {
  const t = useTranslations("documents");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);
  const schema = useMemo(() => createDocumentEditSchema(t), [t]);
  const defaultValues = useMemo(
    () => documentToEditFormValues(document),
    [document],
  );

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<DocumentEditFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues,
  });

  const categoryOptions = useMemo(
    () =>
      DOCUMENT_CATEGORY_VALUES.map((value) => ({
        value,
        label: getCategoryLabel(value, t),
      })),
    [t],
  );

  const mutation = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: UpdateDocumentInput;
    }) => updateDocument(id, input),
    onSuccess: async (saved) => {
      setSaveError(null);
      const keys = getDocumentInvalidationKeys({ documentId: saved.id });
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(t("edit.updated"));
      onUpdated?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolveDocumentError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const categoryError = errors.category?.message;
  const categoryHint = t("edit.categoryHint");

  const onSubmit = handleSubmit((values) => {
    setSaveError(null);
    mutation.mutate({
      id: document.id,
      input: documentEditFormValuesToInput(values),
    });
  });

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t("edit.title")}</SheetTitle>
        <SheetDescription>
          {t("edit.description", { name: document.name })}
        </SheetDescription>
      </SheetHeader>
      <form
        onSubmit={onSubmit}
        noValidate
        className="flex min-h-0 flex-1 flex-col"
      >
        <SheetBody className="space-y-5 overflow-y-auto">
          {saveError ? (
            <Alert tone="danger">
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          ) : null}

          <FormField
            htmlFor="edit-document-name"
            label={t("edit.nameLabel")}
            required
            error={errors.name?.message}
          >
            <Input
              id="edit-document-name"
              placeholder={t("edit.namePlaceholder")}
              disabled={isPending}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "edit-document-name",
                errors.name?.message,
              )}
              {...register("name")}
            />
          </FormField>

          <FormField
            htmlFor="edit-document-category"
            label={t("edit.categoryLabel")}
            required
            error={categoryError}
            hint={categoryHint}
          >
            <Controller
              control={control}
              name="category"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isPending}
                >
                  <SelectTrigger
                    id="edit-document-category"
                    aria-label={t("edit.categoryLabel")}
                    aria-invalid={categoryError ? true : undefined}
                    aria-describedby={fieldDescribedBy(
                      "edit-document-category",
                      categoryError,
                      categoryHint,
                    )}
                    onBlur={field.onBlur}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categoryOptions.map((option) => (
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
          <Button
            type="submit"
            disabled={isPending}
            aria-busy={isPending || undefined}
          >
            {isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            {isPending ? t("edit.saving") : t("edit.submit")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface DocumentsEditSheetProps {
  document: DocumentRecord | null;
  onOpenChange: (open: boolean) => void;
  onUpdated?: (document: DocumentRecord) => void;
}

export function DocumentsEditSheet({
  document,
  onOpenChange,
  onUpdated,
}: DocumentsEditSheetProps) {
  return (
    <Sheet open={document !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="sm:max-w-xl">
        {document ? (
          <EditForm
            key={document.id}
            document={document}
            onOpenChange={onOpenChange}
            onUpdated={onUpdated}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
