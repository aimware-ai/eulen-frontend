import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { useApiClient } from "../../lib/api";
import type { AppNotification } from "./api";
import { markReadThrough } from "./api";
import { type NotificationPages, NOTIFICATIONS_KEY, UNREAD_KEY } from "./queries";

/**
 * Marks read what the student has seen (27-notifications.md §6, N2): everything at or before `through`,
 * in one request. The count takes the backend's answer; the list's rows at or after `through` are
 * marked read in place, so a later visit does not show them as new from the cache before it is read
 * again. A failure changes nothing the student sees: the next visit tries again.
 */
export function useMarkRead() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (through: AppNotification) => markReadThrough(client, through.id),
    onSuccess: (count, through) => {
      queryClient.setQueryData(UNREAD_KEY, count);
      markReadInCache(queryClient, through, new Date().toISOString());
    },
  });
}

/** Sets `read_at` on every unread row the list holds at or after `through` (newest-first order). */
export function markReadInCache(
  queryClient: QueryClient,
  through: Pick<AppNotification, "id">,
  at: string,
): void {
  queryClient.setQueryData<NotificationPages>(NOTIFICATIONS_KEY, (data) => {
    if (data === undefined) return data;
    let reached = false;
    return {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        body: page.body.map((row) => {
          if (row.id === through.id) reached = true;
          return reached && row.read_at === null ? { ...row, read_at: at } : row;
        }),
      })),
    };
  });
}

function subscribeVisibility(onChange: () => void): () => void {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/** Whether the page is visible: nothing is marked seen, or said, in a hidden tab. */
export function usePageVisible(): boolean {
  return useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState === "visible",
    () => true,
  );
}
