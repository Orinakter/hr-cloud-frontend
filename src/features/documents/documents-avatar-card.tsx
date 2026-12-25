"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Upload, UserRound, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { uploadAvatar } from "@/lib/api/documents";
import { useAuth } from "@/lib/auth/auth-context";
import { formatBytes } from "@/lib/utils/format";
import {
  AVATAR_FILE_ACCEPT,
  MAX_AVATAR_SIZE_BYTES,
} from "./documents-config";
import { resolveDocumentError } from "./documents-errors";
import {
  isAbortError,
  validateAvatarFile,
  type DocumentFileValidationError,
} from "./documents-utils";

function avatarValidationMessage(
  code: DocumentFileValidationError,
  maxLabel: string,
  t: ReturnType<typeof useTranslations<"documents">>,
): string {
  switch (code) {
    case "required":
      return t("avatar.validation.required");
    case "emptyFile":
      return t("avatar.validation.emptyFile");
    case "fileTooLarge":
      return t("avatar.validation.fileTooLarge", { max: maxLabel });
    case "invalidFileType":
      return t("avatar.validation.invalidFileType");
    case "imageOnly":
      return t("avatar.validation.imageOnly");
  }
}

export function DocumentsAvatarCard() {
  const t = useTranslations("documents");
  const locale = useLocale();
  const { user, reloadSession } = useAuth();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  if (!user) {
    return null;
  }

  const maxLabel = formatBytes(MAX_AVATAR_SIZE_BYTES, locale);
  const hint = t("avatar.chooseHint", { max: maxLabel });

  function clearSelectedFile() {
    setSelectedFile(null);
    setFileError(null);
    setNotice(null);
    setInputKey((value) => value + 1);
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setUploadError(null);
    setNotice(null);
    setProgress(0);
    if (!file) {
      setFileError(null);
      return;
    }
    const validationError = validateAvatarFile(file);
    setFileError(
      validationError
        ? avatarValidationMessage(validationError, maxLabel, t)
        : null,
    );
  }

  async function handleUpload() {
    setUploadError(null);
    setNotice(null);
    if (!selectedFile) {
      setFileError(avatarValidationMessage("required", maxLabel, t));
      return;
    }
    const validationError = validateAvatarFile(selectedFile);
    if (validationError) {
      setFileError(avatarValidationMessage(validationError, maxLabel, t));
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsUploading(true);
    setProgress(0);
    try {
      await uploadAvatar({
        file: selectedFile,
        onProgress: setProgress,
        signal: controller.signal,
      });
      setProgress(100);
      setSelectedFile(null);
      setFileError(null);
      setInputKey((value) => value + 1);
      toast.success(t("avatar.success"));
      try {
        await reloadSession();
      } catch {
        // The upload already succeeded; the profile refreshes on the next session load.
      }
    } catch (error) {
      if (isAbortError(error)) {
        setProgress(0);
        setNotice(t("avatar.cancelled"));
      } else {
        const message = resolveDocumentError(error, t);
        setUploadError(message);
        toast.error(message);
      }
    } finally {
      abortControllerRef.current = null;
      setIsUploading(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-5 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-teal/12 text-brand-teal-ink"
          >
            <UserRound className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
              {t("avatar.title")}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {t("avatar.description")}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="flex shrink-0 flex-col items-center gap-2 sm:w-32">
            <Avatar src={user.avatarUrl} name={user.name} size="xl" />
            <p className="max-w-full truncate text-sm font-semibold text-foreground">
              {user.name}
            </p>
            <p className="max-w-full truncate text-xs text-muted-foreground">
              {user.email}
            </p>
            <span className="sr-only">{t("avatar.current")}</span>
          </div>

          <div className="min-w-0 flex-1 space-y-3">
            {uploadError ? (
              <Alert tone="danger">
                <AlertTitle>{t("avatar.errorTitle")}</AlertTitle>
                <AlertDescription>{uploadError}</AlertDescription>
              </Alert>
            ) : null}
            {notice ? (
              <Alert tone="neutral">
                <AlertDescription>{notice}</AlertDescription>
              </Alert>
            ) : null}

            <FormField
              htmlFor="avatar-file"
              label={t("avatar.choose")}
              required
              error={fileError ?? undefined}
              hint={hint}
            >
              <Input
                key={inputKey}
                id="avatar-file"
                type="file"
                accept={AVATAR_FILE_ACCEPT}
                onChange={handleFileChange}
                disabled={isUploading}
                aria-invalid={fileError ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "avatar-file",
                  fileError ?? undefined,
                  hint,
                )}
                className="h-auto py-2 file:mr-3 file:rounded-md file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-primary"
              />
            </FormField>

            {selectedFile ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-secondary px-3 py-2">
                <p className="min-w-0 truncate text-sm font-medium text-foreground">
                  {t("avatar.selected", {
                    name: selectedFile.name,
                    size: formatBytes(selectedFile.size, locale),
                  })}
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearSelectedFile}
                  disabled={isUploading}
                  aria-label={t("avatar.remove")}
                >
                  <X aria-hidden="true" />
                  {t("avatar.remove")}
                </Button>
              </div>
            ) : null}

            {isUploading ? (
              <div className="space-y-2" role="status" aria-live="polite">
                <div className="flex items-center justify-between gap-2 text-xs font-medium tabular-nums text-muted-foreground">
                  <span>{t("avatar.uploading", { percent: progress })}</span>
                  <span>{progress}%</span>
                </div>
                <Progress
                  value={progress}
                  tone="teal"
                  aria-label={t("avatar.uploading", { percent: progress })}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => abortControllerRef.current?.abort()}
                >
                  <X aria-hidden="true" />
                  {t("avatar.cancel")}
                </Button>
              </div>
            ) : null}

            <Button
              onClick={() => void handleUpload()}
              disabled={isUploading}
              aria-busy={isUploading || undefined}
            >
              {isUploading ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Upload aria-hidden="true" />
              )}
              {isUploading
                ? t("avatar.uploading", { percent: progress })
                : t("avatar.upload")}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
