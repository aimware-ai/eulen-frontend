import { type QueryClient, queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { z } from "../../lib/api/zod";
import { ApiError, type ApiClient, useApiClient } from "../../lib/api";
import type { SourcePagePicture } from "../../components/source";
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

type PageImage = z.output<typeof pageImageSchema>;

const PAGE_KEY = ["citations", "page"] as const;

/** A presigned read address lives five minutes: one older than this is asked for again. */
const ADDRESS_FRESH_MS = 4 * 60_000;

/** Where a page's picture is and its size, or null where none was kept. */
function pageImageOptions(client: ApiClient, citationId: string) {
  return queryOptions({
    queryKey: ["citations", "page-image", citationId],
    queryFn: async ({ signal }): Promise<PageImage | null> => {
      try {
        return await client.request({
          method: "GET",
          path: `/v1/citations/${encodeURIComponent(citationId)}/page`,
          schema: pageImageSchema,
          signal,
        });
      } catch (error) {
        // No picture was kept for this page (a book's, or a deployment without one): the passage stands
        // alone, which is not a failure.
        if (error instanceof ApiError && error.code === "not_found") return null;
        throw error;
      }
    },
    staleTime: ADDRESS_FRESH_MS,
  });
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

/**
 * The picture of the page a citation quotes. A source with no page has none, so nothing is asked for it
 * (the backend answers `not_found` for every such citation). For one with a page, a place is held only
 * once the backend has said there is a picture, at that picture's size: a place that came to nothing
 * would read as a picture that vanished. A failure stays said while it is tried again.
 */
export function usePagePicture(citation: Citation | undefined): SourcePagePicture {
  const client = useApiClient();
  const queryClient = useQueryClient();
  useEffect(() => revokeWithTheCache(queryClient), [queryClient]);
  const citationId = citation?.id ?? "";
  const enabled = citation !== undefined && citation.page !== null;
  const address = pageImageOptions(client, citationId);
  const picture = useQuery({
    queryKey: [...PAGE_KEY, citationId],
    queryFn: async ({ signal }) => {
      const image = await queryClient.fetchQuery(address);
      if (image === null) return null;
      const blob = await client.readFromStorage(image.url, signal).catch((error: unknown) => {
        // Storage may have refused the address itself: the next try asks for another.
        void queryClient.invalidateQueries({ queryKey: address.queryKey, refetchType: "none" });
        throw error;
      });
      return { src: URL.createObjectURL(blob), width: image.width, height: image.height };
    },
    enabled,
    // The picture fetched from its address is kept as bytes.
    staleTime: Number.POSITIVE_INFINITY,
  });
  // Read, never fetched, here: the picture's own query asks for it.
  const known = useQuery({ ...address, enabled: false }).data;
  if (!enabled) return { status: "none" };
  if (picture.isError || (picture.isPending && picture.errorUpdateCount > 0)) {
    return {
      status: "failed",
      retrying: picture.isFetching,
      onRetry: () => void picture.refetch(),
    };
  }
  if (picture.isPending) {
    return known
      ? { status: "loading", width: known.width, height: known.height }
      : { status: "none" };
  }
  return picture.data === null
    ? { status: "none" }
    : { status: "ready", ...picture.data, highlight: passageArea(citation) };
}

/** `CitedSourceResponse` (eulen-backend `GET /v1/citations/{id}/source`). */
const citedSourceSchema = z.object({
  kind: z.enum(["library_item", "attachment"]),
  id: z.uuid(),
  /** The file's type: a PDF opens in the reader, a recording in its player; any other
   * keeps the page's picture. */
  mime: z.string(),
  page: z.number().int().positive().nullable(),
  /** Where in a recording the passage is said; null for anything read, and from an older backend. */
  starts_at_seconds: z.number().nonnegative().nullable().default(null),
  bbox: z
    .object({
      top: z.number(),
      left: z.number(),
      width: z.number(),
      height: z.number(),
    })
    .nullable(),
  quote: z.string(),
});
export type CitedSource = z.output<typeof citedSourceSchema>;

/**
 * The student's own file a citation quotes, where it is one (34-reader-architecture.md §6.2): its kind and
 * id, the page and the passage's rectangle. Null when the source is not the student's own readable file
 * (a book, someone else's file in a shared conversation, a removed one): the backend says `not_found`
 * for all of them alike, and that is not a failure.
 */
export async function fetchCitedSource(
  client: ApiClient,
  citationId: string,
  signal?: AbortSignal,
): Promise<CitedSource | null> {
  try {
    return await client.request({
      method: "GET",
      path: `/v1/citations/${encodeURIComponent(citationId)}/source`,
      schema: citedSourceSchema,
      ...(signal === undefined ? {} : { signal }),
    });
  } catch (error) {
    if (error instanceof ApiError && error.code === "not_found") return null;
    throw error;
  }
}

export function useCitedSource(citationId: string | null) {
  const client = useApiClient();
  return useQuery({
    queryKey: ["citations", "source", citationId ?? ""],
    queryFn: ({ signal }) => fetchCitedSource(client, citationId ?? "", signal),
    enabled: citationId !== null,
    staleTime: 60_000,
  });
}

/**
 * A citation's passage as a rectangle on its page (`CitationResponse.bbox`: fractions of the visible
 * page, top-left origin), or null where it has none or it is not one.
 */
export function passageArea(
  citation: Pick<Citation, "bbox">,
): { top: number; left: number; width: number; height: number } | null {
  const box = citation.bbox;
  if (box === null) return null;
  const { top, left, width, height } = box;
  if (
    top === undefined ||
    left === undefined ||
    width === undefined ||
    height === undefined ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }
  return { top, left, width, height };
}
