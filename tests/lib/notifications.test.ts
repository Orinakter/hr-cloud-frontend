import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  getNotificationInvalidationKeys,
  invalidateNotificationQueries,
  NOTIFICATIONS_RECENT_LIMIT,
  RECENT_NOTIFICATIONS_QUERY,
} from "@/lib/notifications";
import { queryKeys } from "@/lib/queries/keys";
import {
  isNotificationSortBy,
  isNotificationSortOrder,
  isNotificationUnreadFilter,
  NOTIFICATION_SEARCH_MAX_LENGTH,
  NOTIFICATION_SORT_BY_VALUES,
  NOTIFICATION_SORT_ORDER_VALUES,
  NOTIFICATION_TYPE_MAX_LENGTH,
  NOTIFICATION_UNREAD_FILTER_VALUES,
  NOTIFICATIONS_PAGE_SIZE,
} from "@/features/notifications/notifications-config";
import { resolveNotificationError } from "@/features/notifications/notifications-errors";
import { createNotificationFilterSchema } from "@/features/notifications/notifications-schemas";
import {
  buildNotificationListQuery,
  EMPTY_NOTIFICATION_FILTERS,
  formValuesToNotificationFilters,
  hasNotificationFilters,
  isStrictDateOnly,
  notificationFiltersToFormValues,
} from "@/features/notifications/notifications-utils";

const t = createTranslator<Record<string, unknown>, "notifications">({
  locale: "en",
  messages: enMessages,
  namespace: "notifications",
});

const tBn = createTranslator<Record<string, unknown>, "notifications">({
  locale: "bn",
  messages: bnMessages,
  namespace: "notifications",
});

const tHi = createTranslator<Record<string, unknown>, "notifications">({
  locale: "hi",
  messages: hiMessages,
  namespace: "notifications",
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

describe("notifications message catalogs", () => {
  it("keeps identical keys and placeholders across en, bn and hi", () => {
    const en = flattenKeys(enMessages.notifications);
    const bn = flattenKeys(bnMessages.notifications);
    const hi = flattenKeys(hiMessages.notifications);

    expect(Object.keys(bn).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());

    for (const key of Object.keys(en)) {
      const expected = placeholdersFor(en[key] ?? "");
      expect(placeholdersFor(bn[key] ?? "")).toEqual(expected);
      expect(placeholdersFor(hi[key] ?? "")).toEqual(expected);
    }

    for (const locale of [enMessages, bnMessages, hiMessages]) {
      expect(Object.keys(locale.meta.pages.notifications).sort()).toEqual([
        "description",
        "title",
      ]);
    }
  });
});

describe("notifications configuration", () => {
  it("exposes contract-aligned page size, limits and filter guards", () => {
    expect(NOTIFICATIONS_PAGE_SIZE).toBe(10);
    expect(NOTIFICATIONS_RECENT_LIMIT).toBe(6);
    expect(NOTIFICATION_SEARCH_MAX_LENGTH).toBe(150);
    expect(NOTIFICATION_TYPE_MAX_LENGTH).toBe(100);
    expect(RECENT_NOTIFICATIONS_QUERY).toEqual({ page: 1, limit: 6 });
    expect(NOTIFICATION_UNREAD_FILTER_VALUES).toEqual(["all", "unread", "read"]);
    expect(NOTIFICATION_SORT_BY_VALUES).toEqual(["createdAt", "readAt", "type"]);
    expect(NOTIFICATION_SORT_ORDER_VALUES).toEqual(["asc", "desc"]);

    expect(isNotificationUnreadFilter("all")).toBe(true);
    expect(isNotificationUnreadFilter("unread")).toBe(true);
    expect(isNotificationUnreadFilter("read")).toBe(true);
    expect(isNotificationUnreadFilter("archived")).toBe(false);

    expect(isNotificationSortBy("createdAt")).toBe(true);
    expect(isNotificationSortBy("readAt")).toBe(true);
    expect(isNotificationSortBy("type")).toBe(true);
    expect(isNotificationSortBy("title")).toBe(false);

    expect(isNotificationSortOrder("asc")).toBe(true);
    expect(isNotificationSortOrder("desc")).toBe(true);
    expect(isNotificationSortOrder("newest")).toBe(false);
  });
});

describe("notification filter utilities", () => {
  it("validates strict calendar dates", () => {
    expect(isStrictDateOnly("2026-01-31")).toBe(true);
    expect(isStrictDateOnly("2024-02-29")).toBe(true);
    expect(isStrictDateOnly("2026-02-29")).toBe(false);
    expect(isStrictDateOnly("2026-02-30")).toBe(false);
    expect(isStrictDateOnly("2026-1-1")).toBe(false);
    expect(isStrictDateOnly("")).toBe(false);
  });

  it("builds notification list queries with trimmed values and unread mapping", () => {
    expect(
      buildNotificationListQuery({
        page: 1,
        search: "   ",
        unreadFilter: "all",
        filters: EMPTY_NOTIFICATION_FILTERS,
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 1,
      limit: NOTIFICATIONS_PAGE_SIZE,
      sortBy: "createdAt",
      sortOrder: "desc",
    });

    expect(
      buildNotificationListQuery({
        page: 2,
        search: "  leave request ",
        unreadFilter: "unread",
        filters: {
          type: "  LEAVE_REQUESTED  ",
          from: "2026-01-01",
          to: "2026-01-31",
        },
        sortBy: "type",
        sortOrder: "asc",
      }),
    ).toEqual({
      page: 2,
      limit: NOTIFICATIONS_PAGE_SIZE,
      unreadOnly: true,
      type: "LEAVE_REQUESTED",
      search: "leave request",
      from: "2026-01-01",
      to: "2026-01-31",
      sortBy: "type",
      sortOrder: "asc",
    });

    expect(
      buildNotificationListQuery({
        page: Number.NaN,
        search: "",
        unreadFilter: "read",
        filters: EMPTY_NOTIFICATION_FILTERS,
        sortBy: "readAt",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 1,
      limit: NOTIFICATIONS_PAGE_SIZE,
      unreadOnly: false,
      sortBy: "readAt",
      sortOrder: "desc",
    });

    expect(
      buildNotificationListQuery({
        page: 0,
        search: "",
        unreadFilter: "all",
        filters: EMPTY_NOTIFICATION_FILTERS,
        sortBy: "createdAt",
        sortOrder: "desc",
      }).page,
    ).toBe(1);
  });

  it("detects active filters and normalizes form values", () => {
    expect(
      hasNotificationFilters({
        search: "   ",
        unreadFilter: "all",
        filters: EMPTY_NOTIFICATION_FILTERS,
      }),
    ).toBe(false);
    expect(
      hasNotificationFilters({
        search: "leave",
        unreadFilter: "all",
        filters: EMPTY_NOTIFICATION_FILTERS,
      }),
    ).toBe(true);
    expect(
      hasNotificationFilters({
        search: "",
        unreadFilter: "unread",
        filters: EMPTY_NOTIFICATION_FILTERS,
      }),
    ).toBe(true);
    expect(
      hasNotificationFilters({
        search: "",
        unreadFilter: "all",
        filters: { type: "LEAVE_APPROVED", from: "", to: "" },
      }),
    ).toBe(true);
    expect(
      hasNotificationFilters({
        search: "",
        unreadFilter: "all",
        filters: { type: "", from: "2026-01-01", to: "" },
      }),
    ).toBe(true);
    expect(
      hasNotificationFilters({
        search: "",
        unreadFilter: "all",
        filters: { type: "", from: "", to: "2026-01-31" },
      }),
    ).toBe(true);

    const normalized = formValuesToNotificationFilters({
      type: "  LEAVE_APPROVED ",
      from: " 2026-01-01 ",
      to: " 2026-01-31 ",
    });
    expect(normalized).toEqual({
      type: "LEAVE_APPROVED",
      from: "2026-01-01",
      to: "2026-01-31",
    });
    expect(notificationFiltersToFormValues(normalized)).toEqual(normalized);
  });
});

describe("notification filter schema", () => {
  const schema = createNotificationFilterSchema(t);

  it("accepts empty and trimmed valid filters", () => {
    expect(schema.safeParse({ type: "", from: "", to: "" }).success).toBe(true);
    const parsed = schema.safeParse({
      type: "  LEAVE_APPROVED  ",
      from: "2026-01-01",
      to: "2026-01-31",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        type: "LEAVE_APPROVED",
        from: "2026-01-01",
        to: "2026-01-31",
      });
    }
  });

  it("rejects invalid dates, reversed ranges and long types", () => {
    const invalidDate = schema.safeParse({
      type: "",
      from: "2026-02-30",
      to: "",
    });
    expect(invalidDate.success).toBe(false);
    if (!invalidDate.success) {
      expect(invalidDate.error.issues[0]?.message).toBe(
        enMessages.notifications.validation.dateInvalid,
      );
    }

    const reversed = schema.safeParse({
      type: "",
      from: "2026-02-02",
      to: "2026-02-01",
    });
    expect(reversed.success).toBe(false);
    if (!reversed.success) {
      expect(
        reversed.error.issues.some(
          (issue) =>
            issue.path.includes("to") &&
            issue.message === enMessages.notifications.validation.fromAfterTo,
        ),
      ).toBe(true);
    }

    const longType = schema.safeParse({
      type: "A".repeat(NOTIFICATION_TYPE_MAX_LENGTH + 1),
      from: "",
      to: "",
    });
    expect(longType.success).toBe(false);
    if (!longType.success) {
      expect(longType.error.issues[0]?.message).toBe(
        enMessages.notifications.validation.typeTooLong.replace(
          "{max}",
          String(NOTIFICATION_TYPE_MAX_LENGTH),
        ),
      );
    }
  });
});

describe("notification error resolution", () => {
  it("localizes API, network and fallback errors across locales", () => {
    expect(resolveNotificationError(new NetworkError(), t)).toBe(
      enMessages.notifications.errors.network,
    );
    expect(resolveNotificationError(new NetworkError(), tBn)).toBe(
      bnMessages.notifications.errors.network,
    );
    expect(resolveNotificationError(new NetworkError(), tHi)).toBe(
      hiMessages.notifications.errors.network,
    );

    const notFound = new ApiError({
      status: 404,
      code: "NOTIFICATION_NOT_FOUND",
      message: "Not found",
    });
    expect(resolveNotificationError(notFound, t)).toBe(
      enMessages.notifications.errors.codes.NOTIFICATION_NOT_FOUND,
    );
    expect(resolveNotificationError(notFound, tBn)).toBe(
      bnMessages.notifications.errors.codes.NOTIFICATION_NOT_FOUND,
    );
    expect(resolveNotificationError(notFound, tHi)).toBe(
      hiMessages.notifications.errors.codes.NOTIFICATION_NOT_FOUND,
    );

    const unknownCode = new ApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unexpected backend failure",
    });
    expect(resolveNotificationError(unknownCode, t)).toBe(
      "Unexpected backend failure",
    );
    expect(resolveNotificationError(new Error("boom"), t)).toBe(
      enMessages.notifications.errors.generic,
    );
  });
});

describe("notification query invalidation", () => {
  it("targets unread count and all notification list queries", async () => {
    expect(getNotificationInvalidationKeys()).toEqual([
      queryKeys.notifications.unreadCount,
      queryKeys.notifications.listAll,
    ]);

    const client = new QueryClient();
    const invalidateSpy = vi
      .spyOn(client, "invalidateQueries")
      .mockResolvedValue();

    await invalidateNotificationQueries(client);

    expect(invalidateSpy).toHaveBeenCalledTimes(2);
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.notifications.unreadCount,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.notifications.listAll,
    });
  });
});
