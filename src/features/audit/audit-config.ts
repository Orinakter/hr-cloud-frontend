import type { AuditLogListQuery } from "@/lib/api/audit-logs";
import type { SortOrder } from "@/types/api";

export const AUDIT_LOGS_PAGE_SIZE = 10;
export const AUDIT_SEARCH_MAX_LENGTH = 200;
export const AUDIT_ACTION_MAX_LENGTH = 150;
export const AUDIT_ENTITY_TYPE_MAX_LENGTH = 100;
export const AUDIT_ENTITY_ID_MAX_LENGTH = 150;
export const AUDIT_ACTOR_USER_ID_MAX_LENGTH = 100;

export const AUDIT_SORT_BY_VALUES = [
  "createdAt",
  "action",
  "entityType",
] as const satisfies readonly NonNullable<AuditLogListQuery["sortBy"]>[];

export type AuditSortBy = (typeof AUDIT_SORT_BY_VALUES)[number];

export function isAuditSortBy(value: string): value is AuditSortBy {
  return (AUDIT_SORT_BY_VALUES as readonly string[]).includes(value);
}

export const AUDIT_SORT_KEYS: Record<AuditSortBy, string> = {
  createdAt: "directory.sort.createdAt",
  action: "directory.sort.action",
  entityType: "directory.sort.entityType",
};

export const AUDIT_SORT_ORDER_VALUES = [
  "asc",
  "desc",
] as const satisfies readonly SortOrder[];

export const AUDIT_SORT_ORDER_KEYS: Record<SortOrder, string> = {
  asc: "directory.order.ascending",
  desc: "directory.order.descending",
};

export function isAuditSortOrder(value: string): value is SortOrder {
  return value === "asc" || value === "desc";
}
