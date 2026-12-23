import type { useTranslations } from "next-intl";
import type { DocumentListQuery } from "@/lib/api/documents";
import { queryKeys } from "@/lib/queries/keys";
import { formatBytes, formatNumber } from "@/lib/utils/format";
import type {
  DocumentCategory,
  DocumentRecord,
  SortOrder,
  UpdateDocumentInput,
} from "@/types/api";
import {
  DOCUMENT_CATEGORY_KEYS,
  DOCUMENT_FILE_RULES,
  DOCUMENTS_PAGE_SIZE,
  MAX_AVATAR_SIZE_BYTES,
  MAX_DOCUMENT_SIZE_BYTES,
  type DocumentCategoryFilter,
  type DocumentSortBy,
  type DocumentVisibilityFilter,
} from "./documents-config";
import {
  DOCUMENT_CATEGORY_AUTO,
  type DocumentEditFormValues,
  type DocumentUploadFormValues,
} from "./documents-schemas";

type DocumentsTranslator = ReturnType<typeof useTranslations<"documents">>;

export type DocumentFileValidationError =
  | "required"
  | "emptyFile"
  | "fileTooLarge"
  | "invalidFileType"
  | "imageOnly";

export interface DocumentFilters {
  search: string;
  category: DocumentCategoryFilter;
  visibility: DocumentVisibilityFilter;
  employeeId: string;
}

export const EMPTY_DOCUMENT_FILTERS: DocumentFilters = {
  search: "",
  category: "all",
  visibility: "all",
  employeeId: "",
};

export interface DocumentListQueryInput extends DocumentFilters {
  page: number;
  sortBy: DocumentSortBy;
  sortOrder: SortOrder;
}

export function buildDocumentListQuery(
  input: DocumentListQueryInput,
): DocumentListQuery {
  const page =
    Number.isFinite(input.page) && input.page >= 1
      ? Math.floor(input.page)
      : 1;
  const search = input.search.trim();
  return {
    page,
    limit: DOCUMENTS_PAGE_SIZE,
    ...(input.category !== "all" ? { category: input.category } : {}),
    ...(input.visibility !== "all"
      ? { visibility: input.visibility }
      : {}),
    ...(input.employeeId ? { employeeId: input.employeeId } : {}),
    ...(search ? { search } : {}),
    sortBy: input.sortBy,
    sortOrder: input.sortOrder,
  };
}

export function hasDocumentFilters(filters: DocumentFilters): boolean {
  return (
    filters.search.trim().length > 0 ||
    filters.category !== "all" ||
    filters.visibility !== "all" ||
    filters.employeeId !== ""
  );
}

export function getDocumentInvalidationKeys(options?: {
  documentId?: string | null;
  includeStorage?: boolean;
}): readonly (readonly unknown[])[] {
  const keys: (readonly unknown[])[] = [queryKeys.documents.all];
  if (options?.documentId) {
    keys.push(queryKeys.documents.detail(options.documentId));
  }
  if (options?.includeStorage) {
    keys.push(queryKeys.subscription);
  }
  return keys;
}

export function defaultDocumentUploadFormValues(): DocumentUploadFormValues {
  return {
    name: "",
    category: DOCUMENT_CATEGORY_AUTO,
    visibility: "PRIVATE",
    targetType: "organization",
    employeeId: "",
    applicantId: "",
  };
}

export function documentToEditFormValues(
  document: DocumentRecord,
): DocumentEditFormValues {
  return {
    name: document.name,
    category: document.category,
  };
}

export function documentUploadFormValuesToFields(
  values: DocumentUploadFormValues,
): Record<string, string> {
  const fields: Record<string, string> = {
    visibility: values.visibility,
  };
  const name = values.name.trim();
  if (name) {
    fields.name = name;
  }
  if (values.category !== DOCUMENT_CATEGORY_AUTO) {
    fields.category = values.category;
  }
  if (values.targetType === "employee") {
    const employeeId = values.employeeId.trim();
    if (employeeId) {
      fields.employeeId = employeeId;
    }
  }
  if (values.targetType === "applicant") {
    const applicantId = values.applicantId.trim();
    if (applicantId) {
      fields.applicantId = applicantId;
    }
  }
  return fields;
}

export function documentEditFormValuesToInput(
  values: DocumentEditFormValues,
): UpdateDocumentInput {
  return {
    name: values.name.trim(),
    category: values.category,
  };
}

export function validateUploadFile(
  file: File | null,
  options: { maxBytes: number; imageOnly?: boolean },
): DocumentFileValidationError | null {
  if (!file) {
    return "required";
  }
  if (file.size <= 0) {
    return "emptyFile";
  }
  if (file.size > options.maxBytes) {
    return "fileTooLarge";
  }
  const lowerName = file.name.trim().toLowerCase();
  const dotIndex = lowerName.lastIndexOf(".");
  const extension = dotIndex > 0 ? lowerName.slice(dotIndex + 1) : "";
  const rule = DOCUMENT_FILE_RULES.find(
    (entry) => entry.extension === extension,
  );
  if (!rule) {
    return "invalidFileType";
  }
  const mimeType = file.type.trim().toLowerCase();
  if (mimeType && mimeType !== rule.mimeType) {
    return "invalidFileType";
  }
  if (options.imageOnly && !rule.image) {
    return "imageOnly";
  }
  return null;
}

export function validateDocumentFile(
  file: File | null,
  options?: { profileImage?: boolean },
): DocumentFileValidationError | null {
  return validateUploadFile(file, {
    maxBytes: MAX_DOCUMENT_SIZE_BYTES,
    imageOnly: options?.profileImage,
  });
}

export function validateAvatarFile(
  file: File | null,
): DocumentFileValidationError | null {
  return validateUploadFile(file, {
    maxBytes: MAX_AVATAR_SIZE_BYTES,
    imageOnly: true,
  });
}

export function isImageDocument(document: DocumentRecord): boolean {
  return document.mimeType.toLowerCase().startsWith("image/");
}

export function employeeDisplayName(employee: {
  firstName: string;
  lastName: string;
}): string {
  return `${employee.firstName} ${employee.lastName}`.trim();
}

export function applicantDisplayName(applicant: {
  firstName: string;
  lastName: string;
}): string {
  return `${applicant.firstName} ${applicant.lastName}`.trim();
}

export function getDocumentTargetText(
  document: DocumentRecord,
  t: DocumentsTranslator,
): string {
  if (document.employee) {
    return t("targets.employeeWithCode", {
      name: employeeDisplayName(document.employee),
      code: document.employee.employeeCode,
    });
  }
  if (document.applicant) {
    return t("targets.applicantWithEmail", {
      name: applicantDisplayName(document.applicant),
      email: document.applicant.email,
    });
  }
  return t("targets.unattached");
}

export function formatDocumentDimensions(
  document: DocumentRecord,
  locale: string,
  t: DocumentsTranslator,
): string {
  if (document.width === null || document.height === null) {
    return t("placeholders.notSet");
  }
  return t("detail.dimensionsValue", {
    width: formatNumber(document.width, locale),
    height: formatNumber(document.height, locale),
  });
}

export function formatDocumentSize(
  document: DocumentRecord,
  locale: string,
): string {
  return formatBytes(document.sizeBytes, locale);
}

export function getCategoryLabel(
  category: DocumentCategory,
  t: DocumentsTranslator,
): string {
  return t(DOCUMENT_CATEGORY_KEYS[category]);
}

export function isAbortError(error: unknown): boolean {
  if (error instanceof Error && error.name === "AbortError") {
    return true;
  }
  if (typeof DOMException !== "undefined" && error instanceof DOMException) {
    return error.name === "AbortError";
  }
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

export function isSafeSignedUrl(url: string | null | undefined): boolean {
  if (!url) {
    return false;
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    return (
      parsed.hostname.length > 0 &&
      parsed.username === "" &&
      parsed.password === ""
    );
  } catch {
    return false;
  }
}

export function openSignedDocumentLink(
  url: string,
  options: { action: "preview" | "download"; filename?: string },
): boolean {
  if (!isSafeSignedUrl(url)) {
    return false;
  }
  const anchor = globalThis.document.createElement("a");
  anchor.href = url;
  anchor.rel = "noopener noreferrer";
  if (options.action === "download") {
    if (options.filename) {
      anchor.download = options.filename;
    }
  } else {
    anchor.target = "_blank";
  }
  anchor.style.display = "none";
  globalThis.document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  return true;
}
