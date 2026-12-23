"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Controller, useForm, useWatch, type Control } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Upload, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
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
import { uploadDocument } from "@/lib/api/documents";
import { getEmployees } from "@/lib/api/employees";
import { getApplicants } from "@/lib/api/recruitment";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatBytes } from "@/lib/utils/format";
import type { DocumentCategory, DocumentRecord } from "@/types/api";
import {
  DOCUMENT_APPLICANT_OPTIONS_QUERY,
  DOCUMENT_CATEGORY_VALUES,
  DOCUMENT_EMPLOYEE_OPTIONS_QUERY,
  DOCUMENT_FILE_ACCEPT,
  DOCUMENT_VISIBILITY_KEYS,
  MAX_DOCUMENT_SIZE_BYTES,
} from "./documents-config";
import { resolveDocumentError } from "./documents-errors";
import {
  DOCUMENT_CATEGORY_AUTO,
  createDocumentUploadSchema,
  type DocumentTargetType,
  type DocumentUploadFormValues,
} from "./documents-schemas";
import {
  applicantDisplayName,
  defaultDocumentUploadFormValues,
  documentUploadFormValuesToFields,
  employeeDisplayName,
  getCategoryLabel,
  getDocumentInvalidationKeys,
  isAbortError,
  validateDocumentFile,
  type DocumentFileValidationError,
} from "./documents-utils";

interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectFieldProps {
  control: Control<DocumentUploadFormValues>;
  name: "category" | "visibility" | "targetType" | "employeeId" | "applicantId";
  id: string;
  label: string;
  error?: string;
  hint?: string;
  placeholder?: string;
  options: readonly SelectOption[];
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
  disabled,
  required,
}: SelectFieldProps) {
  const describedBy = fieldDescribedBy(id, error, hint);
  return (
    <FormField
      htmlFor={id}
      label={label}
      required={required}
      error={error}
      hint={hint}
    >
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Select
            value={field.value}
            onValueChange={field.onChange}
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
              {options.map((option) => (
                <SelectItem
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                >
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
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

function resolveEffectiveCategory(
  category: DocumentUploadFormValues["category"],
  targetType: DocumentTargetType,
): DocumentCategory {
  if (category !== DOCUMENT_CATEGORY_AUTO) {
    return category;
  }
  if (targetType === "employee") {
    return "EMPLOYEE_DOCUMENT";
  }
  if (targetType === "applicant") {
    return "APPLICANT_RESUME";
  }
  return "OTHER";
}

function uploadValidationMessage(
  code: DocumentFileValidationError,
  maxLabel: string,
  t: ReturnType<typeof useTranslations<"documents">>,
): string {
  switch (code) {
    case "required":
      return t("form.validation.fileRequired");
    case "emptyFile":
      return t("form.validation.emptyFile");
    case "fileTooLarge":
      return t("form.validation.fileTooLarge", { max: maxLabel });
    case "invalidFileType":
      return t("form.validation.invalidFileType");
    case "imageOnly":
      return t("form.validation.imageOnly");
  }
}

interface UploadVariables {
  file: File;
  fields: Record<string, string>;
  signal: AbortSignal;
}

interface UploadFormProps {
  onOpenChange: (open: boolean) => void;
  onUploaded?: (document: DocumentRecord) => void;
}

function UploadForm({ onOpenChange, onUploaded }: UploadFormProps) {
  const t = useTranslations("documents");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can, user } = useAuth();
  const {
    overview,
    hasFeature,
    isLoading: subscriptionLoading,
  } = useSubscription();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [fileRequiredError, setFileRequiredError] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [abortController, setAbortController] = useState<AbortController | null>(
    null,
  );

  const defaultValues = useMemo(() => defaultDocumentUploadFormValues(), []);
  const schema = useMemo(() => createDocumentUploadSchema(t), [t]);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<DocumentUploadFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues,
  });

  const category =
    useWatch({ control, name: "category" }) ?? DOCUMENT_CATEGORY_AUTO;
  const visibility =
    useWatch({ control, name: "visibility" }) ?? "PRIVATE";
  const targetType =
    useWatch({ control, name: "targetType" }) ?? "organization";

  const featureReady =
    !subscriptionLoading && (!overview || hasFeature("documents"));
  const coreHrReady =
    !subscriptionLoading && (!overview || hasFeature("core_hr"));
  const recruitmentReady =
    !subscriptionLoading && (!overview || hasFeature("recruitment"));
  const canReadEmployees = can(PERMISSIONS.EMPLOYEE_READ);
  const canReadApplicants = can(PERMISSIONS.RECRUITMENT_READ);
  const selfEmployeeId = user?.employeeId ?? null;
  const canAttachEmployee =
    (canReadEmployees && coreHrReady) || Boolean(selfEmployeeId && user);
  const canAttachApplicant = canReadApplicants && recruitmentReady;

  const canLoadEmployees =
    featureReady && coreHrReady && canReadEmployees;
  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list(DOCUMENT_EMPLOYEE_OPTIONS_QUERY),
    queryFn: () => getEmployees({ ...DOCUMENT_EMPLOYEE_OPTIONS_QUERY }),
    enabled: canLoadEmployees,
    retry: false,
    staleTime: 60_000,
  });

  const canLoadApplicants = featureReady && canAttachApplicant;
  const applicantsQuery = useQuery({
    queryKey: queryKeys.recruitment.applicants(DOCUMENT_APPLICANT_OPTIONS_QUERY),
    queryFn: () => getApplicants({ ...DOCUMENT_APPLICANT_OPTIONS_QUERY }),
    enabled: canLoadApplicants,
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    return () => {
      abortController?.abort();
    };
  }, [abortController]);

  const maxLabel = formatBytes(MAX_DOCUMENT_SIZE_BYTES, locale);
  const fileHint = t("form.fileHint", { max: maxLabel });
  const profileImageRequired =
    resolveEffectiveCategory(category, targetType) === "PROFILE_IMAGE";
  const fileValidationCode = selectedFile
    ? validateDocumentFile(selectedFile, {
        profileImage: profileImageRequired,
      })
    : null;
  const fileError = selectedFile
    ? fileValidationCode
      ? uploadValidationMessage(fileValidationCode, maxLabel, t)
      : null
    : fileRequiredError
      ? uploadValidationMessage("required", maxLabel, t)
      : null;

  const employeeOptions = useMemo<SelectOption[]>(() => {
    if (canReadEmployees && coreHrReady) {
      return (employeesQuery.data?.data ?? []).map((employee) => {
        const name = employeeDisplayName(employee);
        return {
          value: employee.id,
          label:
            user?.employeeId === employee.id
              ? t("targets.self", { name })
              : name,
        };
      });
    }
    if (selfEmployeeId && user) {
      return [
        {
          value: selfEmployeeId,
          label: t("targets.self", { name: user.name }),
        },
      ];
    }
    return [];
  }, [
    canReadEmployees,
    coreHrReady,
    employeesQuery.data?.data,
    selfEmployeeId,
    t,
    user,
  ]);

  const applicantOptions = useMemo<SelectOption[]>(
    () =>
      (applicantsQuery.data?.data ?? []).map((applicant) => ({
        value: applicant.id,
        label: t("targets.applicantWithEmail", {
          name: applicantDisplayName(applicant),
          email: applicant.email,
        }),
      })),
    [applicantsQuery.data?.data, t],
  );

  const categoryOptions = useMemo<SelectOption[]>(
    () => [
      { value: DOCUMENT_CATEGORY_AUTO, label: t("form.categoryAuto") },
      ...DOCUMENT_CATEGORY_VALUES.map((value) => ({
        value,
        label: getCategoryLabel(value, t),
      })),
    ],
    [t],
  );

  const visibilityOptions = useMemo<SelectOption[]>(
    () =>
      (Object.keys(DOCUMENT_VISIBILITY_KEYS) as Array<
        keyof typeof DOCUMENT_VISIBILITY_KEYS
      >).map((value) => ({
        value,
        label: t(DOCUMENT_VISIBILITY_KEYS[value]),
      })),
    [t],
  );

  const targetOptions = useMemo<SelectOption[]>(
    () => [
      { value: "organization", label: t("form.targetOrganization") },
      {
        value: "employee",
        label: t("form.targetEmployee"),
        disabled: !canAttachEmployee,
      },
      {
        value: "applicant",
        label: t("form.targetApplicant"),
        disabled: !canAttachApplicant,
      },
    ],
    [canAttachApplicant, canAttachEmployee, t],
  );

  const mutation = useMutation({
    mutationFn: (variables: UploadVariables) =>
      uploadDocument({
        file: variables.file,
        fields: variables.fields,
        onProgress: setProgress,
        signal: variables.signal,
      }),
    onSuccess: async (created) => {
      setSubmitError(null);
      setNotice(null);
      setProgress(100);
      const keys = getDocumentInvalidationKeys({
        documentId: created.id,
        includeStorage: true,
      });
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(t("form.created"));
      onUploaded?.(created);
      onOpenChange(false);
    },
    onError: (error) => {
      if (isAbortError(error)) {
        setProgress(0);
        setNotice(t("form.cancelled"));
        return;
      }
      const message = resolveDocumentError(error, t);
      setSubmitError(message);
      toast.error(message);
    },
  });

  const isPending = mutation.isPending || isSubmitting;

  function clearSelectedFile() {
    setSelectedFile(null);
    setFileRequiredError(false);
    setNotice(null);
    setInputKey((value) => value + 1);
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setFileRequiredError(false);
    setSubmitError(null);
    setNotice(null);
    setProgress(0);
  }

  const onSubmit = handleSubmit(
    (values) => {
      setSubmitError(null);
      setNotice(null);
      if (!selectedFile) {
        setFileRequiredError(true);
        return;
      }
      const code = validateDocumentFile(selectedFile, {
        profileImage: profileImageRequired,
      });
      if (code) {
        return;
      }

      const controller = new AbortController();
      setAbortController(controller);
      setProgress(0);
      mutation.mutate({
        file: selectedFile,
        fields: documentUploadFormValuesToFields(values),
        signal: controller.signal,
      });
    },
    () => {
      if (!selectedFile) {
        setFileRequiredError(true);
      }
    },
  );

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t("form.createTitle")}</SheetTitle>
        <SheetDescription>{t("form.createDescription")}</SheetDescription>
      </SheetHeader>
      <form
        onSubmit={onSubmit}
        noValidate
        className="flex min-h-0 flex-1 flex-col"
      >
        <SheetBody className="space-y-6 overflow-y-auto">
          {submitError ? (
            <Alert tone="danger">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}
          {notice ? (
            <Alert tone="neutral">
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          ) : null}

          <FormSection title={t("form.sectionFile")}>
            <FormField
              htmlFor="document-file"
              label={t("form.fileLabel")}
              required
              error={fileError ?? undefined}
              hint={fileHint}
            >
              <Input
                key={inputKey}
                id="document-file"
                type="file"
                accept={DOCUMENT_FILE_ACCEPT}
                onChange={handleFileChange}
                disabled={isPending}
                aria-invalid={fileError ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "document-file",
                  fileError ?? undefined,
                  fileHint,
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
                  onClick={clearSelectedFile}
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
                  <span>
                    {t("form.uploadProgress", { percent: progress })}
                  </span>
                  <span>{progress}%</span>
                </div>
                <Progress
                  value={progress}
                  tone="teal"
                  aria-label={t("form.uploadProgress", { percent: progress })}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => abortController?.abort()}
                >
                  <X aria-hidden="true" />
                  {t("form.cancelUpload")}
                </Button>
              </div>
            ) : null}
          </FormSection>

          <FormSection title={t("form.sectionDetails")}>
            <FormField
              htmlFor="document-name"
              label={t("form.nameLabel")}
              error={errors.name?.message}
              hint={t("form.nameHint")}
            >
              <Input
                id="document-name"
                placeholder={t("form.namePlaceholder")}
                disabled={isPending}
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "document-name",
                  errors.name?.message,
                  t("form.nameHint"),
                )}
                {...register("name")}
              />
            </FormField>

            <SelectField
              control={control}
              name="category"
              id="document-category"
              label={t("form.categoryLabel")}
              error={errors.category?.message}
              hint={t("form.categoryAutoHint")}
              options={categoryOptions}
              disabled={isPending}
            />

            <SelectField
              control={control}
              name="visibility"
              id="document-visibility"
              label={t("form.visibilityLabel")}
              error={errors.visibility?.message}
              hint={
                visibility === "PUBLIC"
                  ? t("visibilities.publicHint")
                  : t("visibilities.privateHint")
              }
              options={visibilityOptions}
              disabled={isPending}
            />
          </FormSection>

          <FormSection title={t("form.sectionTarget")}>
            <SelectField
              control={control}
              name="targetType"
              id="document-target-type"
              label={t("form.targetLabel")}
              error={errors.targetType?.message}
              hint={t("form.targetHint")}
              options={targetOptions}
              disabled={isPending}
            />

            {targetType === "employee" ? (
              <>
                <SelectField
                  control={control}
                  name="employeeId"
                  id="document-employee"
                  label={t("form.employeeLabel")}
                  required
                  error={errors.employeeId?.message}
                  hint={
                    employeeOptions.length === 0 &&
                    !employeesQuery.isLoading
                      ? t("form.employeeUnavailable")
                      : undefined
                  }
                  placeholder={t("form.employeePlaceholder")}
                  options={employeeOptions}
                  disabled={
                    isPending ||
                    employeesQuery.isLoading ||
                    !canAttachEmployee
                  }
                />
                {employeesQuery.isError && canLoadEmployees ? (
                  <Alert tone="warning">
                    <AlertDescription>
                      {t("form.employeeLookupError")}
                    </AlertDescription>
                  </Alert>
                ) : null}
              </>
            ) : null}

            {targetType === "applicant" ? (
              <>
                <SelectField
                  control={control}
                  name="applicantId"
                  id="document-applicant"
                  label={t("form.applicantLabel")}
                  required
                  error={errors.applicantId?.message}
                  hint={
                    !canAttachApplicant
                      ? t("form.applicantUnavailable")
                      : applicantOptions.length === 0 &&
                          !applicantsQuery.isLoading
                        ? t("form.applicantsEmpty")
                        : undefined
                  }
                  placeholder={t("form.applicantPlaceholder")}
                  options={applicantOptions}
                  disabled={
                    isPending ||
                    applicantsQuery.isLoading ||
                    !canAttachApplicant
                  }
                />
                {applicantsQuery.isError && canLoadApplicants ? (
                  <Alert tone="warning">
                    <AlertDescription>
                      {t("form.applicantLookupError")}
                    </AlertDescription>
                  </Alert>
                ) : null}
              </>
            ) : null}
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
          <Button
            type="submit"
            disabled={isPending}
            aria-busy={isPending || undefined}
          >
            {isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Upload aria-hidden="true" />
            )}
            {isPending ? t("form.uploading") : t("form.submit")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface DocumentsUploadSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUploaded?: (document: DocumentRecord) => void;
}

export function DocumentsUploadSheet({
  open,
  onOpenChange,
  onUploaded,
}: DocumentsUploadSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="sm:max-w-xl">
        {open ? (
          <UploadForm onOpenChange={onOpenChange} onUploaded={onUploaded} />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
