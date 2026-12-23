import type { EmployeeListQuery } from "@/lib/api/employees";
import type { DocumentListQuery } from "@/lib/api/documents";
import type { ApplicantListQuery } from "@/lib/api/recruitment";
import type {
  DocumentCategory,
  DocumentVisibility,
  SortOrder,
} from "@/types/api";

export const DOCUMENTS_PAGE_SIZE = 10;
export const DOCUMENTS_LOOKUP_PAGE_SIZE = 100;
export const DOCUMENT_NAME_MAX_LENGTH = 200;
export const DOCUMENT_SEARCH_MAX_LENGTH = 150;
export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;
export const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;

export const DOCUMENT_CATEGORY_VALUES = [
  "EMPLOYEE_DOCUMENT",
  "PROFILE_IMAGE",
  "APPLICANT_RESUME",
  "ORGANIZATION_DOCUMENT",
  "OTHER",
] as const satisfies readonly DocumentCategory[];

export const DOCUMENT_CATEGORY_FILTER_VALUES = [
  "all",
  ...DOCUMENT_CATEGORY_VALUES,
] as const;
export type DocumentCategoryFilter =
  (typeof DOCUMENT_CATEGORY_FILTER_VALUES)[number];

export const DOCUMENT_VISIBILITY_VALUES = [
  "PRIVATE",
  "PUBLIC",
] as const satisfies readonly DocumentVisibility[];

export const DOCUMENT_VISIBILITY_FILTER_VALUES = [
  "all",
  ...DOCUMENT_VISIBILITY_VALUES,
] as const;
export type DocumentVisibilityFilter =
  (typeof DOCUMENT_VISIBILITY_FILTER_VALUES)[number];

export const DOCUMENT_SORT_BY_VALUES = [
  "createdAt",
  "name",
  "sizeBytes",
] as const satisfies readonly NonNullable<DocumentListQuery["sortBy"]>[];
export type DocumentSortBy = (typeof DOCUMENT_SORT_BY_VALUES)[number];

export const DOCUMENT_CATEGORY_KEYS: Record<DocumentCategory, string> = {
  EMPLOYEE_DOCUMENT: "categories.employeeDocument",
  PROFILE_IMAGE: "categories.profileImage",
  APPLICANT_RESUME: "categories.applicantResume",
  ORGANIZATION_DOCUMENT: "categories.organizationDocument",
  OTHER: "categories.other",
};

export const DOCUMENT_CATEGORY_BADGE: Record<
  DocumentCategory,
  "info" | "teal" | "default" | "navy" | "muted"
> = {
  EMPLOYEE_DOCUMENT: "info",
  PROFILE_IMAGE: "teal",
  APPLICANT_RESUME: "default",
  ORGANIZATION_DOCUMENT: "navy",
  OTHER: "muted",
};

export const DOCUMENT_VISIBILITY_KEYS: Record<DocumentVisibility, string> = {
  PRIVATE: "visibilities.private",
  PUBLIC: "visibilities.public",
};

export const DOCUMENT_VISIBILITY_BADGE: Record<
  DocumentVisibility,
  "muted" | "success"
> = {
  PRIVATE: "muted",
  PUBLIC: "success",
};

export const DOCUMENT_SORT_KEYS: Record<DocumentSortBy, string> = {
  createdAt: "directory.sort.createdAt",
  name: "directory.sort.name",
  sizeBytes: "directory.sort.sizeBytes",
};

export interface DocumentFileRule {
  extension: string;
  mimeType: string;
  image: boolean;
}

export const DOCUMENT_FILE_RULES: readonly DocumentFileRule[] = [
  { extension: "jpg", mimeType: "image/jpeg", image: true },
  { extension: "jpeg", mimeType: "image/jpeg", image: true },
  { extension: "png", mimeType: "image/png", image: true },
  { extension: "gif", mimeType: "image/gif", image: true },
  { extension: "webp", mimeType: "image/webp", image: true },
  { extension: "pdf", mimeType: "application/pdf", image: false },
  {
    extension: "docx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    image: false,
  },
  { extension: "doc", mimeType: "application/msword", image: false },
];

export const DOCUMENT_FILE_ACCEPT =
  ".jpg,.jpeg,.png,.gif,.webp,.pdf,.doc,.docx,image/jpeg,image/png,image/gif,image/webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export const AVATAR_FILE_ACCEPT =
  ".jpg,.jpeg,.png,.gif,.webp,image/jpeg,image/png,image/gif,image/webp";

export const DOCUMENT_EMPLOYEE_OPTIONS_QUERY = {
  page: 1,
  limit: DOCUMENTS_LOOKUP_PAGE_SIZE,
  sortBy: "firstName",
  sortOrder: "asc",
} as const satisfies EmployeeListQuery;

export const DOCUMENT_APPLICANT_OPTIONS_QUERY = {
  page: 1,
  limit: DOCUMENTS_LOOKUP_PAGE_SIZE,
  sortBy: "createdAt",
  sortOrder: "desc",
} as const satisfies ApplicantListQuery;

export function isDocumentCategory(value: string): value is DocumentCategory {
  return (DOCUMENT_CATEGORY_VALUES as readonly string[]).includes(value);
}

export function isDocumentCategoryFilter(
  value: string,
): value is DocumentCategoryFilter {
  return (DOCUMENT_CATEGORY_FILTER_VALUES as readonly string[]).includes(value);
}

export function isDocumentVisibility(
  value: string,
): value is DocumentVisibility {
  return (DOCUMENT_VISIBILITY_VALUES as readonly string[]).includes(value);
}

export function isDocumentVisibilityFilter(
  value: string,
): value is DocumentVisibilityFilter {
  return (DOCUMENT_VISIBILITY_FILTER_VALUES as readonly string[]).includes(
    value,
  );
}

export function isDocumentSortBy(value: string): value is DocumentSortBy {
  return (DOCUMENT_SORT_BY_VALUES as readonly string[]).includes(value);
}

export function isDocumentSortOrder(value: string): value is SortOrder {
  return value === "asc" || value === "desc";
}
