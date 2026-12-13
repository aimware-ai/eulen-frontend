import { lazySchema, z } from "../../lib/api/zod";

/**
 * The search page's address, checked where the route is matched: kept apart from the page, so matching
 * the route never loads the page itself (the Library's `search.ts` is apart for the same reason).
 */

/** The longest search the backend takes (`eulen/chat/search.py`). */
export const MAX_SEARCH_LENGTH = 200;

/** What the search page's address holds: the words searched for. */
export interface HistorySearch {
  q?: string;
}

const text = lazySchema(() => z.string().trim().min(1).max(MAX_SEARCH_LENGTH));

/** The page's search, checked: a malformed value is dropped rather than failing the page. */
export function validateHistorySearch(search: Record<string, unknown>): HistorySearch {
  const q = text().safeParse(search["q"]);
  return q.success ? { q: q.data } : {};
}
