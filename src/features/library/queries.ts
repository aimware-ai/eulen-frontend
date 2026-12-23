import {
  type InfiniteData,
  type QueryClient,
  useInfiniteQuery,
  useQueries,
  useQuery,
} from "@tanstack/react-query";
import { type Page, useApiClient } from "../../lib/api";
import { pollDelay } from "../attachments/queries";
import {
  fetchItem,
  fetchLibraryCapabilities,
  fetchManagers,
  fetchReferences,
  fetchTags,
  fetchTranscript,
  isReading,
  type ItemsQuery,
  type LibraryItem,
  listItems,
  listRemovedItems,
} from "./api";

/**
 * The Library's server state (25-library-architecture.md §5): every key under `["library"]`, so one
 * invalidation reaches all of it.
 */
export const LIBRARY_KEY = ["library"] as const;
export const ITEMS_KEY = ["library", "items"] as const;
const REMOVED_KEY = ["library", "removed"] as const;
export const TAGS_KEY = ["library", "tags"] as const;
export const LIBRARY_CAPABILITIES_KEY = ["library", "capabilities"] as const;
export const MANAGERS_KEY = ["library", "managers"] as const;

export function itemsKey(query: ItemsQuery) {
  return [...ITEMS_KEY, query] as const;
}

export function itemKey(id: string) {
  return ["library", "item", id] as const;
}

export function referencesKey(id: string) {
  return ["library", "references", id] as const;
}

type ItemPages = InfiniteData<Page<LibraryItem[]>, string | null>;

/** The student's items for a search, newest first, a page at a time on the backend's cursor. */
export function useLibraryItems(query: ItemsQuery, enabled = true) {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: itemsKey(query),
    queryFn: ({ pageParam, signal }) => listItems(client, query, pageParam, { signal }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    enabled,
  });
}

/** The items filed under one course (46-courses.md §4.3), newest first: a course page's materials. */
export function useCourseItems(courseId: string) {
  return useLibraryItems({ q: "", kind: null, tag: null, course: courseId });
}

/** The items removed and still kept; read only while they are being looked at. */
export function useRemovedItems(enabled: boolean) {
  const client = useApiClient();
  return useQuery({
    queryKey: REMOVED_KEY,
    queryFn: ({ signal }) => listRemovedItems(client, signal),
    enabled,
  });
}

/** What is said in a recording. It is read from the file once, so it does not change. */
export function useTranscript(id: string) {
  const client = useApiClient();
  return useQuery({
    queryKey: ["library", "transcript", id],
    queryFn: ({ signal }) => fetchTranscript(client, id, signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/** How often a ready file's page reads it again: before its 300 s link lapses (A §9). */
export const LINK_REFRESH_MS = 240_000;

/**
 * One item. A file still being read is looked at again (1 s → 5 s) until it is settled; a ready file is
 * read again before its link expires. Both pause while the tab is hidden.
 */
export function useLibraryItem(id: string) {
  const client = useApiClient();
  return useQuery({
    queryKey: itemKey(id),
    queryFn: ({ signal }) => fetchItem(client, id, signal),
    refetchInterval: (query) => {
      const item = query.state.data;
      if (item === undefined) return false;
      if (isReading(item)) return pollDelay(query.state.dataUpdateCount);
      return item.url === null ? false : LINK_REFRESH_MS;
    },
  });
}

/**
 * The files in a list that the backend is still reading, looked at until each is settled; each answer is
 * written into the lists that show it, so a row moves from "Reading" to ready in place.
 */
export function useReadingItems(ids: readonly string[], queryClient: QueryClient) {
  const client = useApiClient();
  useQueries({
    queries: ids.map((id) => ({
      queryKey: itemKey(id),
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const item = await fetchItem(client, id, signal);
        writeItem(queryClient, item, { includeItem: false });
        return item;
      },
      refetchInterval: (query: {
        state: { data: LibraryItem | undefined; dataUpdateCount: number };
      }) =>
        query.state.data !== undefined && !isReading(query.state.data)
          ? false
          : pollDelay(query.state.dataUpdateCount),
    })),
  });
}

export function useLibraryTags() {
  const client = useApiClient();
  return useQuery({ queryKey: TAGS_KEY, queryFn: ({ signal }) => fetchTags(client, signal) });
}

export function useLibraryCapabilities() {
  const client = useApiClient();
  return useQuery({
    queryKey: LIBRARY_CAPABILITIES_KEY,
    queryFn: ({ signal }) => fetchLibraryCapabilities(client, signal),
  });
}

/** A paper's own reference list, read only where the backend has one (`has_references`). */
export function useReferences(id: string, enabled: boolean) {
  const client = useApiClient();
  return useQuery({
    queryKey: referencesKey(id),
    queryFn: ({ signal }) => fetchReferences(client, id, signal),
    enabled,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/** The reference managers; looked at every 5 s while something is on its way (`watching`). */
export function useManagers(watching: boolean) {
  const client = useApiClient();
  return useQuery({
    queryKey: MANAGERS_KEY,
    queryFn: ({ signal }) => fetchManagers(client, signal),
    refetchInterval: watching ? 5_000 : false,
  });
}

// ---------- Writing what the backend answered into what is shown ----------

/** Puts an item's new state everywhere it is shown: its own read and every list page holding it. */
export function writeItem(
  queryClient: QueryClient,
  item: LibraryItem,
  { includeItem = true }: { includeItem?: boolean } = {},
) {
  if (includeItem) {
    // A list's item carries no link; the item's own read keeps the one it has.
    queryClient.setQueryData<LibraryItem>(itemKey(item.id), (old) =>
      old === undefined ? undefined : { ...item, url: item.url ?? old.url },
    );
  }
  queryClient.setQueriesData<ItemPages>({ queryKey: ITEMS_KEY }, (data) =>
    data === undefined
      ? undefined
      : {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            body: page.body.map((each) => (each.id === item.id ? { ...item, url: null } : each)),
          })),
        },
  );
}

/** Takes items out of every list page at once (a removal, before the backend has answered). */
export function dropItems(queryClient: QueryClient, ids: ReadonlySet<string>) {
  queryClient.setQueriesData<ItemPages>({ queryKey: ITEMS_KEY }, (data) =>
    data === undefined
      ? undefined
      : {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            body: page.body.filter((each) => !ids.has(each.id)),
          })),
        },
  );
}

/** The lists, tags and storage are read again: an item came, went or changed its tags. */
export function refreshLibrary(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: ITEMS_KEY });
  void queryClient.invalidateQueries({ queryKey: REMOVED_KEY });
  void queryClient.invalidateQueries({ queryKey: TAGS_KEY });
  void queryClient.invalidateQueries({ queryKey: LIBRARY_CAPABILITIES_KEY });
}
