import type {
  AuditLog,
  Notification,
  NotificationListQuery,
  PaginationMeta,
  UnreadCountResult,
} from "@/types/api";
import { apiDelete, apiGet, apiGetWithMeta, apiPatch } from "./client";

export function getUnreadNotificationCount(): Promise<UnreadCountResult> {
  return apiGet<UnreadCountResult>("/notifications/unread-count");
}

export interface NotificationReadAllResult {
  updatedCount: number;
}

export function markAllNotificationsRead(): Promise<NotificationReadAllResult> {
  return apiPatch<NotificationReadAllResult>("/notifications/read-all");
}

export function getNotifications(
  query?: NotificationListQuery,
): Promise<{ data: Notification[]; meta: PaginationMeta }> {
  return apiGetWithMeta<Notification[]>(
    "/notifications",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function markNotificationRead(id: string): Promise<Notification> {
  return apiPatch<Notification>(`/notifications/${encodeURIComponent(id)}/read`);
}

export function deleteNotification(id: string): Promise<{ deleted: boolean }> {
  return apiDelete<{ deleted: boolean }>(`/notifications/${encodeURIComponent(id)}`);
}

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
