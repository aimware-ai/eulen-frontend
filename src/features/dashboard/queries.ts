import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useApiClient } from "../../lib/api";
import { fetchDashboard, listRecaps } from "./api";
import { DASHBOARD_KEY, RECAPS_KEY } from "./keys";

/**
 * `GET /v1/dashboard`. Read again when the student comes back to the tab (TanStack Query's default) and
 * when a notification arrives (`NotificationsStream`): a task's finding or the week's recap changes it.
 * Not polled: nothing on it changes on its own between those moments except the clock, and the dates it
 * shows are relative to the moment it was read.
 */
export function useDashboard() {
  const client = useApiClient();
  return useQuery({
    queryKey: DASHBOARD_KEY,
    queryFn: ({ signal }) => fetchDashboard(client, signal),
  });
}

/** Every recap the student has, latest week first (D23). Read when "Earlier weeks" is opened. */
export function useRecaps() {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: RECAPS_KEY,
    queryFn: ({ pageParam, signal }) => listRecaps(client, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
  });
}
