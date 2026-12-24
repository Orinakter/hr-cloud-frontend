import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import {
  AUDIT_ACTION_MAX_LENGTH,
  AUDIT_ACTOR_USER_ID_MAX_LENGTH,
  AUDIT_ENTITY_ID_MAX_LENGTH,
  AUDIT_ENTITY_TYPE_MAX_LENGTH,
  AUDIT_LOGS_PAGE_SIZE,
  AUDIT_SEARCH_MAX_LENGTH,
  AUDIT_SORT_BY_VALUES,
  AUDIT_SORT_KEYS,
  AUDIT_SORT_ORDER_KEYS,
  AUDIT_SORT_ORDER_VALUES,
  isAuditSortBy,
  isAuditSortOrder,
} from "@/features/audit/audit-config";
import { resolveAuditLogError } from "@/features/audit/audit-errors";
import { createAuditLogFilterSchema } from "@/features/audit/audit-schemas";
import {
  EMPTY_AUDIT_LOG_FILTERS,
  auditLogFiltersToFormValues,
  buildAuditLogListQuery,
  formatAuditMetadata,
  formValuesToAuditLogFilters,
  hasAuditLogFilters,
  isStrictDateOnly,
} from "@/features/audit/audit-utils";

const t = createTranslator<Record<string, unknown>, "auditLogs">({
  locale: "en",
  messages: enMessages,
  namespace: "auditLogs",
});

function flattenKeys(value: unknown, prefix = ""): Record<string, string> {
  if (typeof value === "string") {
    return { [prefix]: value };
  }
  if (!value || typeof value !== "object") {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, child] of Object.entries(value)) {
    const nextPrefix = prefix ? `${prefix}.${key}` : key;
    Object.assign(result, flattenKeys(child, nextPrefix));
  }
  return result;
}

function placeholdersFor(value: string): string[] {
  return [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "").sort();
}

describe("audit log message catalogs", () => {
  it("keeps identical keys and placeholders across en, bn and hi", () => {
    const en = flattenKeys(enMessages.auditLogs);
    const bn = flattenKeys(bnMessages.auditLogs);
    const hi = flattenKeys(hiMessages.auditLogs);

    expect(Object.keys(bn).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());

    for (const key of Object.keys(en)) {
      const expected = placeholdersFor(en[key] ?? "");
      expect(placeholdersFor(bn[key] ?? "")).toEqual(expected);
      expect(placeholdersFor(hi[key] ?? "")).toEqual(expected);
    }

    for (const locale of [enMessages, bnMessages, hiMessages]) {
      expect(Object.keys(locale.meta.pages.auditLogs).sort()).toEqual([
        "description",
        "title",
      ]);
    }
  });
});

describe("audit log config", () => {
  it("matches the backend audit-log contract limits and values", () => {
    expect(AUDIT_LOGS_PAGE_SIZE).toBe(10);
    expect(AUDIT_SEARCH_MAX_LENGTH).toBe(200);
    expect(AUDIT_ACTION_MAX_LENGTH).toBe(150);
    expect(AUDIT_ENTITY_TYPE_MAX_LENGTH).toBe(100);
    expect(AUDIT_ENTITY_ID_MAX_LENGTH).toBe(150);
    expect(AUDIT_ACTOR_USER_ID_MAX_LENGTH).toBe(100);
    expect(AUDIT_SORT_BY_VALUES).toEqual(["createdAt", "action", "entityType"]);
    expect(AUDIT_SORT_KEYS).toEqual({
      createdAt: "directory.sort.createdAt",
      action: "directory.sort.action",
      entityType: "directory.sort.entityType",
    });
    expect(AUDIT_SORT_ORDER_VALUES).toEqual(["asc", "desc"]);
    expect(AUDIT_SORT_ORDER_KEYS).toEqual({
      asc: "directory.order.ascending",
      desc: "directory.order.descending",
    });
  });

  it("narrows supported sorts and sort orders", () => {
    expect(isAuditSortBy("createdAt")).toBe(true);
    expect(isAuditSortBy("action")).toBe(true);
    expect(isAuditSortBy("entityType")).toBe(true);
    expect(isAuditSortBy("updatedAt")).toBe(false);
    expect(isAuditSortOrder("asc")).toBe(true);
    expect(isAuditSortOrder("desc")).toBe(true);
    expect(isAuditSortOrder("ascending")).toBe(false);
  });

  it("exposes audit log query keys for list, detail and invalidation", () => {
    expect(queryKeys.auditLogs.all).toEqual(["audit-logs"]);
    expect(queryKeys.auditLogs.listAll).toEqual(["audit-logs", "list"]);
    expect(queryKeys.auditLogs.list({ page: 1 })).toEqual([
      "audit-logs",
      "list",
      { page: 1 },
    ]);
    expect(queryKeys.auditLogs.detail("log-1")).toEqual([
      "audit-logs",
      "detail",
      "log-1",
    ]);
  });
});

describe("audit log schemas", () => {
  const schema = createAuditLogFilterSchema(t);
  const validValues = {
    action: "  EMPLOYEE_CREATED  ",
    entityType: "Employee",
    entityId: "emp-1",
    actorUserId: "user-1",
    from: "2026-01-01",
    to: "2026-01-31",
  };

  it("accepts valid filters at boundary lengths and empty optional values", () => {
    expect(schema.safeParse(validValues).success).toBe(true);
    expect(
      schema.safeParse({
        action: "A".repeat(AUDIT_ACTION_MAX_LENGTH),
        entityType: "T".repeat(AUDIT_ENTITY_TYPE_MAX_LENGTH),
        entityId: "I".repeat(AUDIT_ENTITY_ID_MAX_LENGTH),
        actorUserId: "U".repeat(AUDIT_ACTOR_USER_ID_MAX_LENGTH),
        from: "2026-02-28",
        to: "2026-02-28",
      }).success,
    ).toBe(true);
    expect(
      schema.safeParse({
        action: "",
        entityType: "",
        entityId: "",
        actorUserId: "",
        from: "",
        to: "",
      }).success,
    ).toBe(true);
  });

  it("rejects overlong filter fields", () => {
    const action = schema.safeParse({
      ...validValues,
      action: "A".repeat(AUDIT_ACTION_MAX_LENGTH + 1),
    });
    expect(action.success).toBe(false);
    if (!action.success) {
      expect(action.error.issues[0]?.path).toEqual(["action"]);
      expect(action.error.issues[0]?.message).toBe(
        enMessages.auditLogs.validation.actionTooLong.replace(
          "{max}",
          String(AUDIT_ACTION_MAX_LENGTH),
        ),
      );
    }

    const entityType = schema.safeParse({
      ...validValues,
      entityType: "T".repeat(AUDIT_ENTITY_TYPE_MAX_LENGTH + 1),
    });
    expect(entityType.success).toBe(false);

    const entityId = schema.safeParse({
      ...validValues,
      entityId: "I".repeat(AUDIT_ENTITY_ID_MAX_LENGTH + 1),
    });
    expect(entityId.success).toBe(false);

    const actorUserId = schema.safeParse({
      ...validValues,
      actorUserId: "U".repeat(AUDIT_ACTOR_USER_ID_MAX_LENGTH + 1),
    });
    expect(actorUserId.success).toBe(false);
  });

  it("rejects invalid dates and reversed date ranges", () => {
    const invalid = schema.safeParse({ ...validValues, from: "2026-02-30" });
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      expect(invalid.error.issues[0]?.path).toEqual(["from"]);
      expect(invalid.error.issues[0]?.message).toBe(
        enMessages.auditLogs.validation.dateInvalid,
      );
    }

    const reversed = schema.safeParse({
      ...validValues,
      from: "2026-02-01",
      to: "2026-01-31",
    });
    expect(reversed.success).toBe(false);
    if (!reversed.success) {
      expect(reversed.error.issues[0]?.path).toEqual(["to"]);
      expect(reversed.error.issues[0]?.message).toBe(
        enMessages.auditLogs.validation.fromAfterTo,
      );
    }
  });
});

describe("audit log utils", () => {
  it("validates strict date-only values", () => {
    expect(isStrictDateOnly("2026-02-28")).toBe(true);
    expect(isStrictDateOnly("2024-02-29")).toBe(true);
    expect(isStrictDateOnly("2026-02-29")).toBe(false);
    expect(isStrictDateOnly("2026-2-8")).toBe(false);
    expect(isStrictDateOnly("not-a-date")).toBe(false);
  });

  it("builds list queries with trimmed search and optional filters", () => {
    expect(
      buildAuditLogListQuery({
        page: 2,
        search: "  employee  ",
        filters: {
          action: "  EMPLOYEE_CREATED ",
          entityType: " Employee ",
          entityId: " emp-1 ",
          actorUserId: " user-1 ",
          from: " 2026-01-01 ",
          to: " 2026-01-31 ",
        },
        sortBy: "action",
        sortOrder: "asc",
      }),
    ).toEqual({
      page: 2,
      limit: AUDIT_LOGS_PAGE_SIZE,
      search: "employee",
      action: "EMPLOYEE_CREATED",
      entityType: "Employee",
      entityId: "emp-1",
      actorUserId: "user-1",
      from: "2026-01-01",
      to: "2026-01-31",
      sortBy: "action",
      sortOrder: "asc",
    });

    expect(
      buildAuditLogListQuery({
        page: 0,
        search: "   ",
        filters: EMPTY_AUDIT_LOG_FILTERS,
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 1,
      limit: AUDIT_LOGS_PAGE_SIZE,
      sortBy: "createdAt",
      sortOrder: "desc",
    });

    expect(
      buildAuditLogListQuery({
        page: 2.9,
        search: "",
        filters: EMPTY_AUDIT_LOG_FILTERS,
        sortBy: "entityType",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 2,
      limit: AUDIT_LOGS_PAGE_SIZE,
      sortBy: "entityType",
      sortOrder: "desc",
    });
  });

  it("detects active filters and converts between form and committed filters", () => {
    expect(
      hasAuditLogFilters({ search: "  ", filters: EMPTY_AUDIT_LOG_FILTERS }),
    ).toBe(false);
    expect(
      hasAuditLogFilters({
        search: "",
        filters: { ...EMPTY_AUDIT_LOG_FILTERS, from: "2026-01-01" },
      }),
    ).toBe(true);

    expect(
      formValuesToAuditLogFilters({
        action: "  EMPLOYEE_CREATED ",
        entityType: " Employee ",
        entityId: " emp-1 ",
        actorUserId: " user-1 ",
        from: "2026-01-01",
        to: "2026-01-31",
      }),
    ).toEqual({
      action: "EMPLOYEE_CREATED",
      entityType: "Employee",
      entityId: "emp-1",
      actorUserId: "user-1",
      from: "2026-01-01",
      to: "2026-01-31",
    });

    const filters = {
      action: "EMPLOYEE_CREATED",
      entityType: "Employee",
      entityId: "emp-1",
      actorUserId: "user-1",
      from: "2026-01-01",
      to: "2026-01-31",
    };
    expect(auditLogFiltersToFormValues(filters)).toEqual(filters);
  });

  it("formats metadata JSON safely", () => {
    expect(formatAuditMetadata(null)).toBeNull();
    expect(formatAuditMetadata({ entityId: "emp-1", changed: ["name"] })).toBe(
      JSON.stringify({ entityId: "emp-1", changed: ["name"] }, null, 2),
    );
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(formatAuditMetadata(circular as never)).toBeNull();
  });
});

describe("audit log error resolution", () => {
  it("resolves catalog codes, network failures and generic fallback", () => {
    const notFound = new ApiError({
      status: 404,
      code: "AUDIT_LOG_NOT_FOUND",
      message: "Audit log not found",
    });
    expect(resolveAuditLogError(notFound, t)).toBe(
      enMessages.auditLogs.errors.codes.AUDIT_LOG_NOT_FOUND,
    );

    const forbidden = new ApiError({
      status: 403,
      code: "FORBIDDEN",
      message: "Forbidden",
    });
    expect(resolveAuditLogError(forbidden, t)).toBe(
      enMessages.auditLogs.errors.codes.FORBIDDEN,
    );

    expect(resolveAuditLogError(new NetworkError(), t)).toBe(
      enMessages.auditLogs.errors.network,
    );

    const unknown = new ApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Backend failure",
    });
    expect(resolveAuditLogError(unknown, t)).toBe("Backend failure");
    expect(resolveAuditLogError({}, t)).toBe(
      enMessages.auditLogs.errors.generic,
    );
  });
});
