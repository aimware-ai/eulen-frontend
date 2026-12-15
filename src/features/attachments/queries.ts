import { useQueries, useQuery } from "@tanstack/react-query";
import { useApiClient } from "../../lib/api";
import { type Attachment, fetchAttachment, fetchAttachmentCapabilities, isSettled } from "./api";

/** `GET /v1/capabilities/attachments`: the backend says it may be kept for the session. */
export const ATTACHMENT_CAPABILITIES_KEY = ["capabilities", "attachments"] as const;

export function attachmentKey(attachmentId: string) {
  return ["attachments", attachmentId] as const;
}

/** What may be attached: the types, their caps and the most per message. */
export function useAttachmentCapabilities() {
  const client = useApiClient();
  return useQuery({
    queryKey: ATTACHMENT_CAPABILITIES_KEY,
    queryFn: ({ signal }) => fetchAttachmentCapabilities(client, signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/** 1 s, 2 s, 4 s, then 5 s between looks (doc 19 §9.2). */
export function pollDelay(looks: number): number {
  return Math.min(5_000, 1_000 * 2 ** Math.max(0, looks - 1));
}

/**
 * Where the backend's reading of each file stands, looked at again until it is `ready` or `failed`:
 * nothing pushes it (doc 19 §12). The looks pause while the tab is hidden (TanStack Query's default),
 * and stop once the file is settled.
 */
export function useAttachmentStatuses(attachmentIds: readonly string[]): Map<string, Attachment> {
  const client = useApiClient();
  const results = useQueries({
    queries: attachmentIds.map((id) => ({
      queryKey: attachmentKey(id),
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchAttachment(client, id, signal),
      refetchInterval: (query: {
        state: { data: Attachment | undefined; dataUpdateCount: number };
      }) =>
        query.state.data !== undefined && isSettled(query.state.data.ingest_status)
          ? false
          : pollDelay(query.state.dataUpdateCount),
    })),
  });
  const statuses = new Map<string, Attachment>();
  for (const result of results) {
    if (result.data !== undefined) statuses.set(result.data.id, result.data);
  }
  return statuses;
}
