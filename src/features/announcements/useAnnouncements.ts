import { useMutation, useMutationState, useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import {
  ApiError,
  BACKGROUND_ROUNDS,
  backgroundDelay,
  isRetryable,
  useApiClient,
} from "../../lib/api";
import { logger } from "../../lib/log/log";
import { type Announcement, dismissAnnouncement, fetchOpenAnnouncements } from "./api";

const OPEN_KEY = ["announcements", "open"] as const;
const DISMISS_KEY = ["announcements", "dismiss"] as const;

const log = logger("announcements");

/**
 * The ids this session has dismissed: every dismissal started in this page's life, whether its write
 * has landed, is still retrying, or gave up. Read from the query cache's own record of the writes,
 * in memory, so nothing about a dismissal is stored on the device (D28) — and a card the student
 * closed never comes back in this session, whatever the server answers in the meantime.
 */
function useDismissedThisSession(): ReadonlySet<string> {
  const variables = useMutationState({
    filters: { mutationKey: DISMISS_KEY },
    select: (mutation) => mutation.state.variables,
  });
  return new Set(variables.filter((id): id is string => typeof id === "string"));
}

/**
 * The announcements to show: what the backend reports open for this account, minus what was closed
 * in this session. `undefined` until the first answer arrives, so nothing is drawn before the backend
 * has said what is open — a notice closed on another device never flashes here while loading.
 */
export function useOpenAnnouncements(): Announcement[] | undefined {
  const client = useApiClient();
  const dismissed = useDismissedThisSession();
  const { data } = useQuery({
    queryKey: OPEN_KEY,
    queryFn: ({ signal }) => fetchOpenAnnouncements(client, signal),
  });
  return data?.filter((announcement) => !dismissed.has(announcement.id));
}

/**
 * Closes an announcement for good: the caller's card closes at once, and the write runs in the
 * background. Each attempt follows the API client's retry rules; a round that still fails is tried
 * again with a growing wait, paused while the device is offline and resumed when it reconnects. A
 * write that never lands shows no error — the student lost nothing they asked for — and the card stays
 * closed for the rest of the session; it may show again in a later one.
 */
export function useDismissAnnouncement(): (announcementId: string) => void {
  const client = useApiClient();
  const { mutate } = useMutation({
    mutationKey: DISMISS_KEY,
    mutationFn: (announcementId: string) => dismissAnnouncement(client, announcementId),
    // TanStack Query pauses these rounds while the device is offline or the page is hidden, and
    // resumes them when it reconnects or is shown again.
    retry: (failures, error) => isRetryable(error) && failures < BACKGROUND_ROUNDS,
    retryDelay: (failures) => backgroundDelay(failures),
    // Kept for the page's life: the record of what this session closed (`useDismissedThisSession`).
    gcTime: Number.POSITIVE_INFINITY,
    onError: (error, announcementId) => {
      log.warn(
        "The dismissal of announcement {announcementId} could not be saved: {kind} {status} {code}, reference {correlationId}",
        {
          announcementId,
          kind: error instanceof ApiError ? error.kind : "unexpected",
          status: error instanceof ApiError ? error.status : null,
          code: error instanceof ApiError ? error.code : null,
          correlationId: error instanceof ApiError ? error.correlationId : null,
        },
      );
    },
  });
  return useCallback((announcementId: string) => mutate(announcementId), [mutate]);
}
