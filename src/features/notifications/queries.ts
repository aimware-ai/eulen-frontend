import {
  type InfiniteData,
  type QueryClient,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import { type Page, useApiClient } from "../../lib/api";
import { type AppNotification, fetchUnreadCount, listNotifications } from "./api";

/**
 * The notifications' server state (27-notifications.md §6): every key under `["notifications"]`. Settings'
 * switches (`["notifications", "preferences"]`) live under it too, so a switch changed there can refresh
 * the list and the count with `refreshNotifications`.
 */
export const NOTIFICATIONS_KEY = ["notifications", "list"] as const;
export const UNREAD_KEY = ["notifications", "unread"] as const;

export type NotificationPages = InfiniteData<Page<AppNotification[]>>;

/** The list, newest first, a page at a time. */
export function useNotifications() {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: NOTIFICATIONS_KEY,
    queryFn: ({ pageParam, signal }) => listNotifications(client, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
  });
}

/** The backend's unread count, for the rail's badge (N8). Read again when the tab returns. */
export function useUnreadCount() {
  const client = useApiClient();
  return useQuery({
    queryKey: UNREAD_KEY,
    queryFn: ({ signal }) => fetchUnreadCount(client, signal),
    refetchOnWindowFocus: true,
  });
}

/** Reads the list and the count again: something arrived, or which ones reach the app changed. */
export function refreshNotifications(queryClient: QueryClient): Promise<void> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }),
    queryClient.invalidateQueries({ queryKey: UNREAD_KEY }),
  ]).then(() => undefined);
}

/** Every notification the list holds, in its order. */
export function flatten(data: NotificationPages | undefined): AppNotification[] {
  return data === undefined ? [] : data.pages.flatMap((page) => page.body);
}
