import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queries/keys";
import type { NotificationListQuery } from "@/types/api";

export const NOTIFICATIONS_RECENT_LIMIT = 6;

export const RECENT_NOTIFICATIONS_QUERY = {
  page: 1,
  limit: NOTIFICATIONS_RECENT_LIMIT,
} as const satisfies NotificationListQuery;

/** Query keys refreshed after any notification read/delete mutation across all surfaces. */
export function getNotificationInvalidationKeys(): readonly (readonly unknown[])[] {
  return [queryKeys.notifications.unreadCount, queryKeys.notifications.listAll];
}

export async function invalidateNotificationQueries(
  queryClient: QueryClient,
): Promise<void> {
  await Promise.all(
    getNotificationInvalidationKeys().map((queryKey) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
  );
}
