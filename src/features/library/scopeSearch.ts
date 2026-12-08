import type { ApiClient } from "../../lib/api";
import { z } from "../../lib/api/zod";

/**
 * The search behind the composer's `@` list (`scope.ts`), in its own chunk: loaded the first time a
 * student types `@`, so neither its schema nor its request is on the first signed-in page.
 */

const scopeItemSchema = z.object({
  id: z.uuid(),
  kind: z.string(),
  title: z.string(),
  ingest_status: z.string().nullable().default(null),
});

/** The student's items matching `query`, newest first; files still being read or failed left out. */
export async function searchScope(
  client: ApiClient,
  query: string,
  limit: number,
  signal: AbortSignal,
): Promise<{ id: string; kind: string; title: string }[]> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (query.trim() !== "") params.set("query", query.trim());
  const page = await client.requestPage({
    method: "GET",
    path: `/v1/library/items?${params.toString()}`,
    schema: z.array(scopeItemSchema),
    signal,
  });
  return page.body
    .filter((item) => item.ingest_status === null || item.ingest_status === "ready")
    .map(({ id, kind, title }) => ({ id, kind, title }));
}
