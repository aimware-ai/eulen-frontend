import { type QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { z } from "../../lib/api/zod";
import { ApiError, type ApiClient, useApiClient } from "../../lib/api";
import type { Citation, ThreadDetail } from "../conversation";

/**
 * A cited source beside its answer (20-chat.md §5.7): the citation, found in the thread as it is read,
 * and the picture of its page where the backend kept one (`GET /v1/citations/{id}/page`), fetched from
 * storage into a `blob:` address.
 */

/** The citation `citationId` names in a reading of a thread, or `undefined`. */
export function findCitation(
  detail: ThreadDetail | undefined,
  citationId: string,
): Citation | undefined {
  for (const message of detail?.messages ?? []) {
    const found = message.citations.find((citation) => citation.id === citationId);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** `PageImageResponse`. */
const pageImageSchema = z.object({
  url: z.url(),
  page: z.number().int(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export type PagePicture =
  { kind: "none" } | { kind: "picture"; src: string; width: number; height: number };

const PAGE_KEY = ["citations", "page"] as const;

function pageKey(citationId: string) {
  return [...PAGE_KEY, citationId] as const;
}

async function fetchPagePicture(
  client: ApiClient,
  citationId: string,
  signal: AbortSignal,
): Promise<PagePicture> {
  let image: z.output<typeof pageImageSchema>;
  try {
    image = await client.request({
      method: "GET",
      path: `/v1/citations/${encodeURIComponent(citationId)}/page`,
      schema: pageImageSchema,
      signal,
    });
  } catch (error) {
    // No picture was kept for this page (a book's, or a deployment without one): the passage stands
    // alone, which is not a failure.
    if (error instanceof ApiError && error.code === "not_found") return { kind: "none" };
    throw error;
  }
  const blob = await client.readFromStorage(image.url, signal);
  return {
    kind: "picture",
    src: URL.createObjectURL(blob),
    width: image.width,
    height: image.height,
  };
}

/** Each `blob:` address is freed when its entry leaves the cache, as profile pictures' are. */
const revoking = new WeakSet<QueryClient>();

function revokeWithTheCache(queryClient: QueryClient) {
  if (revoking.has(queryClient)) return;
  revoking.add(queryClient);
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "removed") return;
    const [scope, kind] = event.query.queryKey;
    const data: unknown = event.query.state.data;
    if (
      scope === PAGE_KEY[0] &&
      kind === PAGE_KEY[1] &&
      typeof data === "object" &&
      data !== null &&
      "src" in data &&
      typeof data.src === "string"
    ) {
      URL.revokeObjectURL(data.src);
    }
  });
}

/** The page picture of a citation: loading, none, ready, or failed with a way to try again. */
export function usePagePicture(citationId: string | null) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  useEffect(() => revokeWithTheCache(queryClient), [queryClient]);
  return useQuery({
    queryKey: pageKey(citationId ?? ""),
    queryFn: ({ signal }) => {
      if (citationId === null) throw new Error("not enabled");
      return fetchPagePicture(client, citationId, signal);
    },
    enabled: citationId !== null,
    // A presigned read address lives five minutes; the picture fetched from it is kept as bytes.
    staleTime: Number.POSITIVE_INFINITY,
  });
}
