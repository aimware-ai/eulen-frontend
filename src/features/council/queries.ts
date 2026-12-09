import {
  type InfiniteData,
  type QueryClient,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import { type Page, useApiClient } from "../../lib/api";
import { type CouncilSummary, fetchSession, listSessions } from "./api";

/** Council's server state: every key under `["council"]`. */
export const SESSIONS_KEY = ["council", "sessions"] as const;
export const sessionKey = (sessionId: string) => ["council", "session", sessionId] as const;

export type SessionPages = InfiniteData<Page<CouncilSummary[]>>;

/** The student's past sessions, newest first, a page at a time. */
export function useSessions(enabled = true) {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: SESSIONS_KEY,
    queryFn: ({ pageParam, signal }) => listSessions(client, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    enabled,
  });
}

/** One deliberation. Read again when the tab returns, since a stage may have finished meanwhile. */
export function useSession(sessionId: string) {
  const client = useApiClient();
  return useQuery({
    queryKey: sessionKey(sessionId),
    queryFn: ({ signal }) => fetchSession(client, sessionId, signal),
    refetchOnWindowFocus: true,
  });
}

/** Every session the list holds, in its order. */
export function flattenSessions(data: SessionPages | undefined): CouncilSummary[] {
  return data === undefined ? [] : data.pages.flatMap((page) => page.body);
}

/** A session changed: its page and the list read it again. */
export function refreshSession(queryClient: QueryClient, sessionId: string): Promise<void> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: sessionKey(sessionId) }),
    queryClient.invalidateQueries({ queryKey: SESSIONS_KEY }),
  ]).then(() => undefined);
}
