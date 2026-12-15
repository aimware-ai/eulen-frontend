import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError, type ApiClient, useApiClient } from "../../lib/api";
import { fetchAttachment } from "../attachments/api";
import { attachmentKey, pollDelay } from "../attachments/queries";
import { fetchItem } from "../library/api";
import { itemKey, LINK_REFRESH_MS } from "../library/queries";
import type { CitedSource } from "../chat/source";

/**
 * The files the reader opens, and how their bytes reach it (34-reader-architecture.md §5, §7). A file is
 * the student's own: a Library upload (`GET /v1/library/items/{id}`) or a chat attachment
 * (`GET /v1/attachments/{id}`), each read under its own ownership check, each carrying a presigned read
 * address (300 s) once Eulen has read it. The reader asks for the whole file from that address, telling
 * its progress, and keeps the bytes in the query cache a short while, so moving from a conversation's
 * source to the full reader does not fetch it again. Range requests are not used: the address lapses
 * after five minutes, which a reading session outlives, and a PDF Eulen reads is at most 25 MB.
 */

export type FileKind = "library" | "attachment";

export interface ReadableFile {
  kind: FileKind;
  id: string;
  title: string;
  mime: string | null;
  /** `reading` while Eulen reads it; `ready`; `failed` with why; anything else the backend says. */
  status: "reading" | "ready" | "failed" | "unknown";
  errorReason: string | null;
  /** The presigned read address of a ready file, or null. */
  url: string | null;
}

export const PDF = "application/pdf";

function statusOf(value: string | null): ReadableFile["status"] {
  if (value === "pending" || value === "processing") return "reading";
  if (value === "ready" || value === "failed") return value;
  return "unknown";
}

async function fetchReadable(
  client: ApiClient,
  kind: FileKind,
  id: string,
  signal: AbortSignal,
): Promise<ReadableFile> {
  if (kind === "library") {
    const item = await fetchItem(client, id, signal);
    // Only an uploaded file has bytes to read; a passage or a reference is not a file.
    if (item.kind !== "upload") {
      throw new ApiError("Not a file", {
        kind: "http",
        status: 404,
        code: "not_found",
        retryable: false,
      });
    }
    return {
      kind,
      id,
      title: item.title,
      mime: item.mime,
      status: statusOf(item.ingest_status),
      errorReason: item.error_reason,
      url: item.url,
    };
  }
  const attachment = await fetchAttachment(client, id, signal);
  return {
    kind,
    id,
    title: attachment.filename,
    mime: attachment.mime,
    status: statusOf(attachment.ingest_status),
    errorReason: attachment.error_reason,
    url: attachment.url,
  };
}

export function readableKey(kind: FileKind, id: string) {
  return kind === "library" ? [...itemKey(id), "readable"] : [...attachmentKey(id), "readable"];
}

/**
 * One file the reader may open. A file still being read is looked at again (1 s → 5 s) until it is
 * settled; a ready file's address is renewed before it lapses. Both pause while the tab is hidden.
 */
export function useReadableFile(kind: FileKind, id: string) {
  const client = useApiClient();
  return useQuery({
    queryKey: readableKey(kind, id),
    queryFn: ({ signal }) => fetchReadable(client, kind, id, signal),
    refetchInterval: (query) => {
      const file = query.state.data;
      if (file === undefined) return false;
      if (file.status === "reading") return pollDelay(query.state.dataUpdateCount);
      return file.url === null ? false : LINK_REFRESH_MS;
    },
    retry: (count, error) =>
      !(error instanceof ApiError && error.code === "not_found") && count < 2,
  });
}

/** Where a whole file stands on its way to the browser. */
export interface Arrival {
  received: number;
  total: number | null;
}

const BYTES_KEEP_MS = 120_000;

/**
 * The file's bytes, read once from its presigned address with their progress. An address that lapsed
 * meanwhile (`403`, not retried) is renewed once from the backend and the read tried again.
 */
export function useFileBytes(file: ReadableFile | undefined) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [arrival, setArrival] = useState<Arrival | null>(null);
  const ready = file !== undefined && file.status === "ready" && file.url !== null;
  const query = useQuery({
    queryKey: ["reader", "bytes", file?.kind ?? "", file?.id ?? ""],
    queryFn: async ({ signal }) => {
      if (file === undefined || file.url === null) throw new Error("not enabled");
      const read = (url: string) =>
        client.readFileFromStorage(url, {
          signal,
          onProgress: (received, total) => setArrival({ received, total }),
        });
      let blob: Blob;
      try {
        blob = await read(file.url);
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 403)) throw error;
        const renewed = await queryClient.fetchQuery({
          queryKey: readableKey(file.kind, file.id),
          queryFn: ({ signal: renewing }) => fetchReadable(client, file.kind, file.id, renewing),
          staleTime: 0,
        });
        if (renewed.url === null) throw error;
        blob = await read(renewed.url);
      }
      return blob.arrayBuffer();
    },
    enabled: ready,
    // The bytes do not change under an id; they are kept for a moment after the reader closes.
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: BYTES_KEEP_MS,
    retry: false,
  });
  return { ...query, arrival };
}

/** The reader's kind of file for a cited source's kind. */
export function fileKindOf(source: CitedSource): FileKind {
  return source.kind === "library_item" ? "library" : "attachment";
}

/** The reader's address for a file, at a page or a citation's passage. */
export function readerHref(
  kind: FileKind,
  id: string,
  at: { page?: number | undefined; citation?: string | undefined } = {},
): string {
  const search = new URLSearchParams();
  if (at.page !== undefined) search.set("page", String(at.page));
  if (at.citation !== undefined) search.set("citation", at.citation);
  const query = search.toString();
  return `/read/${kind}/${encodeURIComponent(id)}${query === "" ? "" : `?${query}`}`;
}
