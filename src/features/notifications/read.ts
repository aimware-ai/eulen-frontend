import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { useApiClient } from "../../lib/api";
import type { AppNotification } from "./api";
import { markReadThrough } from "./api";
import { type NotificationPages, NOTIFICATIONS_KEY, UNREAD_KEY } from "./queries";

/**
 * Marks read what the student has seen (27-notifications.md §6, N2): everything at or before `through`,
 * in one request. The count takes the backend's answer, after any read of it already under way is
 * cancelled, so an older answer cannot land on top of it; the list's rows at or after `through` take
 * the instant the backend wrote, so a later visit does not show them as new from the cache. Resolves
 * with that instant (`Marked.read_at`), which the page keeps to know what this visit marked. A failure
 * changes nothing the student sees: the next visit tries again.
 */
export function useMarkRead() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (through: AppNotification) => markReadThrough(client, through.id),
    onSuccess: async (marked, through) => {
      await queryClient.cancelQueries({ queryKey: UNREAD_KEY });
      queryClient.setQueryData(UNREAD_KEY, marked.count);
      if (marked.read_at !== null) markReadInCache(queryClient, through, marked.read_at);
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

/**
 * Keeps only the list's first page, for when the page is left: the cache otherwise holds every page the
 * student scrolled to, and each arrival or return to the tab would read every one of them again.
 */
export function keepFirstPage(queryClient: QueryClient): void {
  queryClient.setQueryData<NotificationPages>(NOTIFICATIONS_KEY, (data) =>
    data === undefined || data.pages.length <= 1
      ? data
      : { pages: data.pages.slice(0, 1), pageParams: data.pageParams.slice(0, 1) },
  );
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
