import type {
  CreateWorkflowInput,
  DeletedFlag,
  PaginationMeta,
  SortOrder,
  Workflow,
} from "@/types/api";
import { apiDelete, apiGet, apiGetWithMeta, apiPatch, apiPost } from "./client";

export interface WorkflowListQuery {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  sortBy?: "name" | "createdAt" | "updatedAt";
  sortOrder?: SortOrder;
}

export function getWorkflows(
  query?: WorkflowListQuery,
): Promise<{ data: Workflow[]; meta: PaginationMeta }> {
  return apiGetWithMeta<Workflow[]>(
    "/workflows",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getWorkflow(id: string): Promise<Workflow> {
  return apiGet<Workflow>(`/workflows/${encodeURIComponent(id)}`);
}

export function createWorkflow(input: CreateWorkflowInput): Promise<Workflow> {
  return apiPost<Workflow>("/workflows", input);
}

export function updateWorkflow(id: string, input: Partial<CreateWorkflowInput>): Promise<Workflow> {
  return apiPatch<Workflow>(`/workflows/${encodeURIComponent(id)}`, input);
}

export function deleteWorkflow(id: string): Promise<DeletedFlag> {
  return apiDelete<DeletedFlag>(`/workflows/${encodeURIComponent(id)}`);
}
