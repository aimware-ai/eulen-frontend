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
}

/** The items matching `query` (what follows `@`); nothing while the list is closed (`null`). */
export function useLibraryScope(query: string | null): { items: ScopeItem[]; pending: boolean } {
  const client = useApiClient();
  const [settled, setSettled] = useState<string | null>(query);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(query), SCOPE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);
  const search = useQuery({
    queryKey: ["library", "scope", settled],
    queryFn: async ({ signal }) => {
      const { searchScope } = await import("./scopeSearch");
      return searchScope(client, settled ?? "", SCOPE_RESULTS, signal);
    },
    enabled: settled !== null && query !== null,
    staleTime: 30_000,
    // The last matches stay while the next search runs, so the rows do not blink as the student types.
    placeholderData: (previous) => previous,
  });
  if (query === null) return { items: [], pending: false };
  return {
    items: search.data ?? [],
    pending: settled !== query || search.isFetching,
  };
}
