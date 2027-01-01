import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useApiClient } from "../../lib/api";

/**
 * The Library's items a message can be narrowed to, searched as the student types after `@`
 * (25-library-architecture.md §11; 26-library.md §4.6). The composer is on the first signed-in page, so
 * only this hook is there: the search itself (`scopeSearch.ts`) loads the first time a list opens.
 */

/** How many matches the list shows. */
export const SCOPE_RESULTS = 8;
/** How long typing rests before the search is asked for. */
const SCOPE_DELAY_MS = 300;

export interface ScopeItem {
  id: string;
  kind: string;
  title: string;
  /** A paper known to have been retracted. */
  retracted: boolean;
}

/** How many matches the Sources panel lists: it is for choosing several. */
export const PICKER_RESULTS = 20;

/**
 * The items matching `query` (what follows `@`, or what is typed in the Sources panel's search);
 * nothing while the list is closed (`null`).
 */
export function useLibraryScope(
  query: string | null,
  limit: number = SCOPE_RESULTS,
): { items: ScopeItem[]; waiting: boolean; pending: boolean; failed: boolean; retry: () => void } {
  const client = useApiClient();
  const [settled, setSettled] = useState<string | null>(query);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(query), SCOPE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);
  const search = useQuery({
    queryKey: ["library", "scope", settled, limit],
    queryFn: async ({ signal }) => {
      const { searchScope } = await import("./scopeSearch");
      return searchScope(client, settled ?? "", limit, signal);
    },
    enabled: settled !== null && query !== null,
    staleTime: 30_000,
    // The last matches stay while the next search runs, so the rows do not blink as the student types.
    placeholderData: (previous) => previous,
  });
  const retry = () => void search.refetch();
  if (query === null) return { items: [], waiting: false, pending: false, failed: false, retry };
  return {
    items: search.data?.items ?? [],
    waiting: search.data?.waiting ?? false,
    pending: settled !== query || search.isFetching,
    failed: search.isError && !search.isFetching,
    retry,
  };
}
