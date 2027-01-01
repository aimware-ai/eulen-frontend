import type { ApiClient } from "../../lib/api";
import { z } from "../../lib/api/zod";
import type { ScopeItem } from "./scope";

/**
 * The search behind the composer's `@` list (`scope.ts`), in its own chunk: loaded the first time a
 * student types `@`, so neither its schema nor its request is on the first signed-in page.
 */

const scopeItemSchema = z.object({
  id: z.uuid(),
  kind: z.string(),
  title: z.string(),
  ingest_status: z.string().nullable().default(null),
  source_retracted: z.boolean().default(false),
});

/** A file read and ready to answer from; items that are not files carry no status. */
function ready(status: string | null): boolean {
  return status === null || status === "ready";
}

/**
 * The student's items matching `query`, newest first; files still being read or failed left out, and
 * `waiting` when one still being read was, so a list left empty by them does not claim to be empty.
 */
export async function searchScope(
  client: ApiClient,
  query: string,
  limit: number,
  signal: AbortSignal,
): Promise<{ items: ScopeItem[]; waiting: boolean }> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (query.trim() !== "") params.set("query", query.trim());
  const page = await client.requestPage({
    method: "GET",
    path: `/v1/library/items?${params.toString()}`,
    schema: z.array(scopeItemSchema),
    signal,
  });
  return {
    items: page.body
      .filter((item) => ready(item.ingest_status))
      .map(({ id, kind, title, source_retracted }) => ({
        id,
        kind,
        title,
        retracted: source_retracted,
      })),
    waiting: page.body.some(
      (item) => !ready(item.ingest_status) && item.ingest_status !== "failed",
    ),
  };
}
