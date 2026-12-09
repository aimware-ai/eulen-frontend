import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useApiClient } from "../../lib/api";
import { THREADS_KEY } from "../conversation";
import type { ThreadPage } from "../conversation/api";
import { listArchivedThreads, searchThreads, type ThreadSearchPage } from "./api";

/**
 * The archived list and a search, cached under the thread list's key, so everything that changes the
 * list (a turn finishing, a rename, an archive, bringing one back) reads them again too
 * (19-workspace-architecture.md §6: `THREADS_KEY` is invalidated by prefix).
 */
export const ARCHIVED_KEY = [...THREADS_KEY, "archived"] as const;
export const searchKey = (q: string) => [...THREADS_KEY, "search", q] as const;

/** The student's archived threads, most recently active first, a page at a time. */
export function useArchivedThreads() {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: ARCHIVED_KEY,
    queryFn: ({ pageParam, signal }) => listArchivedThreads(client, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page: ThreadPage) => page.next_cursor,
  });
}

/** The student's threads matching `q`, a page at a time; nothing is asked while `q` is empty. */
export function useThreadSearch(q: string) {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: searchKey(q),
    queryFn: ({ pageParam, signal }) => searchThreads(client, q, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page: ThreadSearchPage) => page.next_cursor,
    enabled: q !== "",
    // A refined search keeps the last results on screen until its own arrive, rather than flashing
    // the placeholder at every pause in typing.
    placeholderData: keepPreviousData,
  });
}
