import type { AuditLogListQuery } from "@/lib/api/audit-logs";
import {
  isValidDateValue,
  parseDateValue,
  toDateInputValue,
} from "@/lib/utils/format";
import type { JsonValue, SortOrder } from "@/types/api";
import { AUDIT_LOGS_PAGE_SIZE, type AuditSortBy } from "./audit-config";
import type { AuditLogFilterFormValues } from "./audit-schemas";

const DATE_INPUT_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface AuditLogFilters {
  action: string;
  entityType: string;
  entityId: string;
  actorUserId: string;
  from: string;
  to: string;
}

export const EMPTY_AUDIT_LOG_FILTERS: AuditLogFilters = {
  action: "",
  entityType: "",
  entityId: "",
  actorUserId: "",
  from: "",
  to: "",
};

export const EMPTY_AUDIT_LOG_FILTER_FORM_VALUES: AuditLogFilterFormValues = {
  action: "",
  entityType: "",
  entityId: "",
  actorUserId: "",
  from: "",
  to: "",
};

/** Strict `YYYY-MM-DD` date check that rejects rollover dates like 2026-02-30. */
export function isStrictDateOnly(value: string): boolean {
  if (!DATE_INPUT_PATTERN.test(value) || !isValidDateValue(value)) {
    return false;
  }
  return toDateInputValue(parseDateValue(value)) === value;
}

export interface AuditLogListFilterInput {
  search: string;
  filters: AuditLogFilters;
}

export interface AuditLogListQueryInput extends AuditLogListFilterInput {
  page: number;
  sortBy: AuditSortBy;
  sortOrder: SortOrder;
}

export function buildAuditLogListQuery(
  input: AuditLogListQueryInput,
): AuditLogListQuery {
  const page =
    Number.isFinite(input.page) && input.page >= 1
      ? Math.floor(input.page)
      : 1;
  const search = input.search.trim();
  const action = input.filters.action.trim();
  const entityType = input.filters.entityType.trim();
  const entityId = input.filters.entityId.trim();
  const actorUserId = input.filters.actorUserId.trim();
  const from = input.filters.from.trim();
  const to = input.filters.to.trim();

  return {
    page,
    limit: AUDIT_LOGS_PAGE_SIZE,
    ...(action ? { action } : {}),
    ...(entityType ? { entityType } : {}),
    ...(entityId ? { entityId } : {}),
    ...(actorUserId ? { actorUserId } : {}),
    ...(search ? { search } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    sortBy: input.sortBy,
    sortOrder: input.sortOrder,
  };
}

export function hasAuditLogFilters(input: AuditLogListFilterInput): boolean {
  return (
    input.search.trim().length > 0 ||
    input.filters.action.trim().length > 0 ||
    input.filters.entityType.trim().length > 0 ||
    input.filters.entityId.trim().length > 0 ||
    input.filters.actorUserId.trim().length > 0 ||
    input.filters.from.trim().length > 0 ||
    input.filters.to.trim().length > 0
  );
}

export function formValuesToAuditLogFilters(
  values: AuditLogFilterFormValues,
): AuditLogFilters {
  return {
    action: values.action.trim(),
    entityType: values.entityType.trim(),
    entityId: values.entityId.trim(),
    actorUserId: values.actorUserId.trim(),
    from: values.from.trim(),
    to: values.to.trim(),
  };
}

export function auditLogFiltersToFormValues(
  filters: AuditLogFilters,
): AuditLogFilterFormValues {
  return {
    action: filters.action,
    entityType: filters.entityType,
    entityId: filters.entityId,
    actorUserId: filters.actorUserId,
    from: filters.from,
    to: filters.to,
  };
}

/** Serializes audit metadata for the detail drawer; returns null when absent or non-serializable. */
export function formatAuditMetadata(metadata: JsonValue): string | null {
  if (metadata === null || metadata === undefined) {
    return null;
  }
  try {
    return JSON.stringify(metadata, null, 2) ?? null;
  } catch {
    return null;
  }
}
