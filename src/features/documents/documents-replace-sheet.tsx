"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, RefreshCw, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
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
import { replaceDocumentFile } from "@/lib/api/documents";
import { formatBytes } from "@/lib/utils/format";
import type { DocumentRecord } from "@/types/api";
import {
  DOCUMENT_FILE_ACCEPT,
  MAX_DOCUMENT_SIZE_BYTES,
} from "./documents-config";
import { resolveDocumentError } from "./documents-errors";
import {
  getDocumentInvalidationKeys,
  isAbortError,
  validateDocumentFile,
  type DocumentFileValidationError,
} from "./documents-utils";

function replaceValidationMessage(
  code: DocumentFileValidationError,
  maxLabel: string,
  t: ReturnType<typeof useTranslations<"documents">>,
): string {
  switch (code) {
    case "required":
      return t("replace.validation.fileRequired");
    case "emptyFile":
      return t("replace.validation.emptyFile");
    case "fileTooLarge":
      return t("replace.validation.fileTooLarge", { max: maxLabel });
    case "invalidFileType":
      return t("replace.validation.invalidFileType");
    case "imageOnly":
      return t("replace.validation.imageOnly");
  }
}

interface ReplaceVariables {
  documentId: string;
  file: File;
  signal: AbortSignal;
}

interface ReplaceFormProps {
  document: DocumentRecord;
  onOpenChange: (open: boolean) => void;
  onReplaced?: (document: DocumentRecord) => void;
}

function ReplaceForm({
  document,
  onOpenChange,
  onReplaced,
}: ReplaceFormProps) {
  const t = useTranslations("documents");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [showRequiredError, setShowRequiredError] = useState(false);
  const [replaceError, setReplaceError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const profileImage = document.category === "PROFILE_IMAGE";
  const maxLabel = formatBytes(MAX_DOCUMENT_SIZE_BYTES, locale);
  const fileHint = t("replace.fileHint", { max: maxLabel });
  const hint =
    profileImage ? `${fileHint} ${t("replace.profileImageHint")}` : fileHint;

  const fileValidationCode = useMemo(
    () =>
      selectedFile
        ? validateDocumentFile(selectedFile, { profileImage })
        : null,
    [profileImage, selectedFile],
  );
  const fileError = selectedFile
    ? fileValidationCode
      ? replaceValidationMessage(fileValidationCode, maxLabel, t)
      : null
    : showRequiredError
      ? replaceValidationMessage("required", maxLabel, t)
      : null;

  const mutation = useMutation({
    mutationFn: (variables: ReplaceVariables) =>
      replaceDocumentFile(variables.documentId, {
        file: variables.file,
        onProgress: setProgress,
        signal: variables.signal,
      }),
    onSuccess: async (saved) => {
      setReplaceError(null);
      setNotice(null);
      setProgress(100);
      const keys = getDocumentInvalidationKeys({
        documentId: saved.id,
        includeStorage: true,
      });
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(t("replace.replaced"));
      onReplaced?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      if (isAbortError(error)) {
        setProgress(0);
        setNotice(t("replace.cancelled"));
        return;
      }
      setReplaceError(resolveDocumentError(error, t));
    },
  });

  const isPending = mutation.isPending;

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setShowRequiredError(false);
    setReplaceError(null);
    setNotice(null);
    setProgress(0);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReplaceError(null);
    setNotice(null);
    if (!selectedFile) {
      setShowRequiredError(true);
      return;
    }
    const code = validateDocumentFile(selectedFile, { profileImage });
    if (code) {
      return;
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setProgress(0);
    mutation.mutate({
      documentId: document.id,
      file: selectedFile,
      signal: controller.signal,
    });
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t("replace.title")}</SheetTitle>
        <SheetDescription>
          {t("replace.description", { name: document.name })}
        </SheetDescription>
      </SheetHeader>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex min-h-0 flex-1 flex-col"
      >
        <SheetBody className="space-y-5 overflow-y-auto">
          <p className="rounded-lg border border-border bg-surface-secondary px-3 py-2 text-sm font-medium text-muted-foreground">
            {t("replace.currentFile", {
              name: document.originalName,
              size: formatBytes(document.sizeBytes, locale),
            })}
          </p>

          {replaceError ? (
            <Alert tone="danger">
              <AlertTitle>{t("replace.errorTitle")}</AlertTitle>
              <AlertDescription>{replaceError}</AlertDescription>
            </Alert>
          ) : null}
          {notice ? (
            <Alert tone="neutral">
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          ) : null}

          <FormField
            htmlFor="replace-file"
            label={t("replace.fileLabel")}
            required
            error={fileError ?? undefined}
            hint={hint}
          >
            <Input
              key={inputKey}
              id="replace-file"
              type="file"
              accept={DOCUMENT_FILE_ACCEPT}
              onChange={handleFileChange}
              disabled={isPending}
              aria-invalid={fileError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "replace-file",
                fileError ?? undefined,
                hint,
              )}
              className="h-auto py-2 file:mr-3 file:rounded-md file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-primary"
            />
          </FormField>

          {selectedFile ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-secondary px-3 py-2">
              <p className="min-w-0 truncate text-sm font-medium text-foreground">
                {t("form.selectedFile", {
                  name: selectedFile.name,
                  size: formatBytes(selectedFile.size, locale),
                })}
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedFile(null);
                  setShowRequiredError(false);
                  setNotice(null);
                  setInputKey((value) => value + 1);
                }}
                disabled={isPending}
                aria-label={t("form.removeFile")}
              >
                <X aria-hidden="true" />
                {t("form.removeFile")}
              </Button>
            </div>
          ) : null}

          {isPending ? (
            <div className="space-y-2" role="status" aria-live="polite">
              <div className="flex items-center justify-between gap-2 text-xs font-medium tabular-nums text-muted-foreground">
                <span>{t("replace.progress", { percent: progress })}</span>
                <span>{progress}%</span>
              </div>
              <Progress
                value={progress}
                tone="teal"
                aria-label={t("replace.progress", { percent: progress })}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => abortControllerRef.current?.abort()}
              >
                <X aria-hidden="true" />
                {t("replace.cancelUpload")}
              </Button>
            </div>
          ) : null}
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
              <RefreshCw aria-hidden="true" />
            )}
            {isPending ? t("replace.saving") : t("replace.submit")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface DocumentsReplaceSheetProps {
  document: DocumentRecord | null;
  onOpenChange: (open: boolean) => void;
  onReplaced?: (document: DocumentRecord) => void;
}

export function DocumentsReplaceSheet({
  document,
  onOpenChange,
  onReplaced,
}: DocumentsReplaceSheetProps) {
  return (
    <Sheet open={document !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="sm:max-w-xl">
        {document ? (
          <ReplaceForm
            key={document.id}
            document={document}
            onOpenChange={onOpenChange}
            onReplaced={onReplaced}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
