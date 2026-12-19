import type {
  AvatarUpdatedResult,
  DeletedFlag,
  DocumentCategory,
  DocumentRecord,
  DocumentVisibility,
  PaginationMeta,
  SignedDownloadLink,
  SortOrder,
  UpdateDocumentInput,
} from "@/types/api";
import { apiDelete, apiGet, apiGetWithMeta, apiPatch, apiRequest, apiUpload, type ApiUploadOptions } from "./client";

export interface DocumentListQuery {
  page?: number;
  limit?: number;
  category?: DocumentCategory;
  visibility?: DocumentVisibility;
  employeeId?: string;
  applicantId?: string;
  uploadedByUserId?: string;
  search?: string;
  sortBy?: "name" | "sizeBytes" | "createdAt" | "updatedAt";
  sortOrder?: SortOrder;
}

export function getDocuments(
  query?: DocumentListQuery,
): Promise<{ data: DocumentRecord[]; meta: PaginationMeta }> {
  return apiGetWithMeta<DocumentRecord[]>(
    "/documents",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getDocument(id: string): Promise<DocumentRecord> {
  return apiGet<DocumentRecord>(`/documents/${encodeURIComponent(id)}`);
}

export interface UploadDocumentInput {
  file: File;
  fields?: Record<string, string>;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

export function uploadDocument(input: UploadDocumentInput): Promise<DocumentRecord> {
  const options: ApiUploadOptions = {
    method: "POST",
    file: input.file,
    fieldName: "file",
    fields: input.fields,
    onProgress: input.onProgress,
    signal: input.signal,
  };
  return apiUpload<DocumentRecord>("/documents", options);
}

export function replaceDocumentFile(
  id: string,
  input: Omit<UploadDocumentInput, "fields">,
): Promise<DocumentRecord> {
  return apiUpload<DocumentRecord>(`/documents/${encodeURIComponent(id)}/file`, {
    method: "PUT",
    file: input.file,
    fieldName: "file",
    onProgress: input.onProgress,
    signal: input.signal,
  });
}

export function updateDocument(id: string, input: UpdateDocumentInput): Promise<DocumentRecord> {
  return apiPatch<DocumentRecord>(`/documents/${encodeURIComponent(id)}`, input);
}

export function deleteDocument(id: string): Promise<DeletedFlag> {
  return apiDelete<DeletedFlag>(`/documents/${encodeURIComponent(id)}`);
}

export async function getDocumentDownloadLink(id: string): Promise<SignedDownloadLink> {
  const result = await apiRequest<SignedDownloadLink>(`/documents/${encodeURIComponent(id)}/download`, {
    method: "GET",
  });
  return result.data;
}

export function uploadAvatar(
  input: Omit<UploadDocumentInput, "fields">,
): Promise<AvatarUpdatedResult> {
  return apiUpload<AvatarUpdatedResult>("/documents/avatar", {
    method: "POST",
    file: input.file,
    fieldName: "file",
    onProgress: input.onProgress,
    signal: input.signal,
  });
}
