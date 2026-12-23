import {
  keepPreviousData,
  type InfiniteData,
  type QueryClient,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import { type Page, useApiClient } from "../../lib/api";
import {
  type DocumentsQuery,
  type DocumentSummary,
  fetchDocument,
  fetchRevision,
  listDocuments,
  listFeedback,
  listOpenProposals,
  listRemovedDocuments,
  listRevisions,
  type Revision,
} from "./api";

/**
 * The Writer's server state (31-writer-architecture.md §5): every key under `["writer"]`. A document's
 * content while it is edited is the editor's and the autosave's, never this cache's: the cache holds
 * what the backend last stored, kept in step by every save (`AutosaveDeps.onStored`).
 */
export const WRITER_KEY = ["writer"] as const;
export const DOCUMENTS_KEY = ["writer", "documents"] as const;
export const documentKey = (id: string) => ["writer", "document", id] as const;
const REMOVED_KEY = [...DOCUMENTS_KEY, "removed"] as const;
export const feedbackKey = (id: string) => ["writer", "feedback", id] as const;
export const revisionsKey = (id: string) => ["writer", "revisions", id] as const;
export const revisionKey = (documentId: string, revisionId: string) =>
  ["writer", "revision", documentId, revisionId] as const;
export const proposalsKey = (id: string) => ["writer", "proposals", id] as const;

export type DocumentPages = InfiniteData<Page<DocumentSummary[]>>;
export type RevisionPages = InfiniteData<Page<Revision[]>>;

const EVERY_DOCUMENT: DocumentsQuery = { q: "", course: null };

/** The student's documents, most recently edited first, a page at a time. */
export function useDocuments(query: DocumentsQuery = EVERY_DOCUMENT, enabled = true) {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: [...DOCUMENTS_KEY, "list", query],
    queryFn: ({ pageParam, signal }) => listDocuments(client, query, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    enabled,
    // The last list stays while the next search runs.
    placeholderData: keepPreviousData,
  });
}

/** The documents deleted and still kept; read only while they are being looked at. */
export function useRemovedDocuments(enabled: boolean) {
  const client = useApiClient();
  return useQuery({
    queryKey: REMOVED_KEY,
    queryFn: ({ signal }) => listRemovedDocuments(client, signal),
    enabled,
  });
}

/** The feedback given on a document, the newest first. */
export function useFeedback(documentId: string) {
  const client = useApiClient();
  return useQuery({
    queryKey: feedbackKey(documentId),
    queryFn: ({ signal }) => listFeedback(client, documentId, signal),
    refetchOnWindowFocus: false,
  });
}

/**
 * One document, read afresh each time it is opened (another device may have changed it since), then
 * never again while it is edited: the editor is the truth for its content, so it is never refetched
 * under the student's typing.
 */
export function useDocument(id: string) {
  const client = useApiClient();
  return useQuery({
    queryKey: documentKey(id),
    queryFn: ({ signal }) => fetchDocument(client, id, signal),
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** The document's history, newest first, a page at a time. */
export function useRevisions(id: string, enabled: boolean) {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: revisionsKey(id),
    queryFn: ({ pageParam, signal }) => listRevisions(client, id, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    enabled,
  });
}

/** One revision in full. A revision never changes once written. */
export function useRevision(documentId: string, revisionId: string | null) {
  const client = useApiClient();
  return useQuery({
    queryKey: revisionKey(documentId, revisionId ?? ""),
    queryFn: ({ signal }) => fetchRevision(client, documentId, revisionId ?? "", signal),
    enabled: revisionId !== null,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/** Eulen's suggestions for the document still waiting for a decision. */
export function useOpenProposals(documentId: string) {
  const client = useApiClient();
  return useQuery({
    queryKey: proposalsKey(documentId),
    queryFn: ({ signal }) => listOpenProposals(client, documentId, signal),
    refetchOnWindowFocus: false,
  });
}

/** The list and a document's history are read again: something was saved, made, deleted or restored. */
export function refreshLists(queryClient: QueryClient, documentId?: string): Promise<void> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: DOCUMENTS_KEY }),
    documentId === undefined
      ? Promise.resolve()
      : queryClient.invalidateQueries({ queryKey: revisionsKey(documentId) }),
  ]).then(() => undefined);
}

/** Every document the list holds, in its order. */
export function flatten<T>(data: InfiniteData<Page<T[]>> | undefined): T[] {
  return data === undefined ? [] : data.pages.flatMap((page) => page.body);
}
