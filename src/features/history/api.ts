import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";
import { type ThreadPage, threadPageSchema, threadSchema } from "../conversation/api";

/**
 * Finding a conversation again (20-chat.md §15): the archived threads and the search, as `eulen-backend`
 * serves them (`eulen/chat/router.py` `list_threads` with `archived`, `search_threads`;
 * `eulen/chat/schemas.py` `ThreadSearchPage`). Kept apart from the conversation engine's contract so it
 * loads with these pages, not with the first one (FRONTEND_TECH_STACK.md §8.1 D).
 */

/** A highlighted run, `[start, end)` in UTF-16 code units: a JavaScript string's own indices. */
const spanSchema = z.object({
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
});
export type TextSpan = z.output<typeof spanSchema>;

const messageMatchSchema = z.object({
  message_id: z.uuid(),
  excerpt: z.string(),
  highlights: z.array(spanSchema),
  truncated_start: z.boolean(),
  truncated_end: z.boolean(),
});

const searchResultSchema = z.object({
  thread: threadSchema,
  title_highlights: z.array(spanSchema),
  message: messageMatchSchema.nullable(),
});
export type ThreadSearchResult = z.output<typeof searchResultSchema>;

export const searchPageSchema = z.object({
  results: z.array(searchResultSchema),
  next_cursor: z.string().min(1).nullable(),
});
export type ThreadSearchPage = z.output<typeof searchPageSchema>;

/** The most words a search holds: the backend refuses more (`search.py`). Its longest length is in
 * `./search`, beside the address it bounds. */
export const MAX_SEARCH_WORDS = 8;
export { MAX_SEARCH_LENGTH } from "./search";

function withSignal(signal: AbortSignal | undefined) {
  return signal === undefined ? {} : { signal };
}

/** A page of the student's archived threads, most recently active first. */
export function listArchivedThreads(
  client: ApiClient,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<ThreadPage> {
  const query = new URLSearchParams({ archived: "true" });
  if (cursor !== null) query.set("cursor", cursor);
  return client.request({
    method: "GET",
    path: `/v1/threads?${query.toString()}`,
    schema: threadPageSchema,
    ...withSignal(signal),
  });
}

/**
 * A page of the student's own threads, archived ones included, whose title or one message holds every
 * word of `q`, most recently active first.
 */
export function searchThreads(
  client: ApiClient,
  q: string,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<ThreadSearchPage> {
  const query = new URLSearchParams({ q });
  if (cursor !== null) query.set("cursor", cursor);
  return client.request({
    method: "GET",
    path: `/v1/threads/search?${query.toString()}`,
    schema: searchPageSchema,
    ...withSignal(signal),
  });
}
