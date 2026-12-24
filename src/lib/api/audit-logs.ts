import type { AuditLog, PaginationMeta } from "@/types/api";
import { apiGet, apiGetWithMeta } from "./client";

export interface AuditLogListQuery {
  page?: number;
  limit?: number;
  action?: string;
  entityType?: string;
  entityId?: string;
  actorUserId?: string;
  search?: string;
  from?: string;
  to?: string;
  sortBy?: "createdAt" | "action" | "entityType";
  sortOrder?: "asc" | "desc";
}

export function getAuditLogs(
  query?: AuditLogListQuery,
): Promise<{ data: AuditLog[]; meta: PaginationMeta }> {
  return apiGetWithMeta<AuditLog[]>(
    "/audit-logs",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getAuditLog(id: string): Promise<AuditLog> {
  return apiGet<AuditLog>(`/audit-logs/${encodeURIComponent(id)}`);
}
