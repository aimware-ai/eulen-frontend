import { type QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useApiClient } from "../../lib/api";
import type { LibraryItem } from "./api";

/**
 * A picture file shown on its item's page (26-library.md §4.3): read once from its presigned address
 * into a `blob:` address, as profile pictures and page pictures are (the content policy admits `blob:`,
 * never the storage origin), and freed when its entry leaves the cache.
 */

const PICTURE_KEY = ["library", "picture"] as const;

const revoking = new WeakSet<QueryClient>();

function revokeWithTheCache(queryClient: QueryClient) {
  if (revoking.has(queryClient)) return;
  revoking.add(queryClient);
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "removed") return;
    const [scope, kind] = event.query.queryKey;
    const data: unknown = event.query.state.data;
    if (scope === PICTURE_KEY[0] && kind === PICTURE_KEY[1] && typeof data === "string") {
      URL.revokeObjectURL(data);
    }
  });
}

/** Whether an item is a picture the page can show: a ready image file with a link to read it from. */
export function isShownPicture(item: LibraryItem): boolean {
  return item.kind === "upload" && item.url !== null && (item.mime ?? "").startsWith("image/");
}

/** The item's picture as a `blob:` address; idle unless the item is a ready picture. */
export function useItemPicture(item: LibraryItem | undefined) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  useEffect(() => revokeWithTheCache(queryClient), [queryClient]);
  const url = item !== undefined && isShownPicture(item) ? item.url : null;
  return useQuery({
    queryKey: [...PICTURE_KEY, item?.id ?? ""],
    queryFn: async ({ signal }) => {
      if (url === null) throw new Error("not enabled");
      return URL.createObjectURL(await client.readFromStorage(url, signal));
    },
    enabled: url !== null,
    // The bytes are kept; the address they came from lives five minutes.
    staleTime: Number.POSITIVE_INFINITY,
  });
}
