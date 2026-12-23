import { useInfiniteQuery } from "@tanstack/react-query";
import { useApiClient } from "../../lib/api";

/**
 * The student's Writer documents as a message can be answered from them (20-chat.md §18.1): most recently
 * edited first, a page at a time. The composer is on the first signed-in page, so only this hook is
 * there: the Writer's requests load the first time a list of them opens.
 */
export function useDocumentScope(open: boolean) {
  const client = useApiClient();
  const documents = useInfiniteQuery({
    queryKey: ["writer", "scope"],
    queryFn: async ({ pageParam, signal }) => {
      const { listDocuments } = await import("./api");
      return listDocuments(client, { q: "", course: null }, pageParam, signal);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    enabled: open,
    // Read again each time a list opens: a document may have been written or renamed since.
    staleTime: 0,
  });
  return {
    items: documents.data?.pages.flatMap((page) => page.body) ?? [],
    pending: open && documents.isFetching,
    failed: documents.isError && !documents.isFetching,
    retry: () => void documents.refetch(),
    more: documents.hasNextPage ? () => void documents.fetchNextPage() : null,
  };
}
