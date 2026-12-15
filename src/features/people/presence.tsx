import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createContext, type ReactNode, use, useEffect, useState } from "react";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import { type ApiError, type StreamStatus, useApiClient } from "../../lib/api";
import { logger } from "../../lib/log/log";
import {
  type Presence,
  type PresenceChange,
  pictureChangeSchema,
  presenceChangeSchema,
  type PresenceMode,
  type PresenceSnapshot,
  presenceSnapshotSchema,
  reportActivity,
  setPresenceMode,
} from "./api";
import { forgetPicture } from "./pictures";

/**
 * Presence, live (`eulen-backend` §16.6): one stream per signed-in page, kept open by the shared SSE
 * client (`lib/api/sse.ts`) and resumed with `Last-Event-ID`, feeding one store that every avatar on
 * the page reads (FRONTEND_TECH_STACK.md §3.5: streaming state lives in a dedicated store fed by the SSE
 * client). The backend decides every state; this module keeps, for each person, the one with the
 * highest version it has been told, and tells the backend when the student is active.
 */

const STREAM_PATH = "/v1/presence/stream";
const DEFAULT_ACTIVITY_SECONDS = 60;

const log = logger("presence");

interface PresenceStore {
  people: Readonly<Record<string, Presence>>;
  /** The account's own mode, once the backend has said it. */
  mode: PresenceMode | null;
  /** How often activity is reported, as the backend asks. */
  activitySeconds: number;
  status: StreamStatus;
  /** Why the stream stopped, when it stopped for a reason no retry can clear. */
  error: ApiError | null;
}

/** `presence` wins over `current` unless it is older: versions only grow, so the highest is newest. */
function newer(current: Presence | undefined, presence: Presence): boolean {
  return current === undefined || presence.version >= current.version;
}

function applySnapshot(store: StoreApi<PresenceStore>, snapshot: PresenceSnapshot) {
  store.setState(({ people }) => {
    // The snapshot is everyone the account may see now: anyone missing from it is no longer visible.
    const next: Record<string, Presence> = {};
    for (const { user_id, state, version } of snapshot.people) {
      const current = people[user_id];
      next[user_id] =
        current !== undefined && current.version > version ? current : { state, version };
    }
    return {
      people: next,
      mode: snapshot.mode,
      activitySeconds: snapshot.activity_interval_seconds,
    };
  });
}

function applyChange(store: StoreApi<PresenceStore>, change: PresenceChange) {
  store.setState(({ people, mode }) => ({
    people: newer(people[change.user_id], change)
      ? { ...people, [change.user_id]: { state: change.state, version: change.version } }
      : people,
    mode: change.mode ?? mode,
  }));
}

function createPresenceStore(): StoreApi<PresenceStore> {
  return createStore<PresenceStore>(() => ({
    people: {},
    mode: null,
    activitySeconds: DEFAULT_ACTIVITY_SECONDS,
    status: "connecting",
    error: null,
  }));
}

const PresenceContext = createContext<StoreApi<PresenceStore> | null>(null);

/** The events of the stream that pointer, key, wheel or touch input or a return to the page raise. */
const ACTIVITY_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

/**
 * Opens the presence stream for everything below it, while it is mounted, and reports the student's
 * activity: on their input or their return to the page, at most once per interval the backend asks for,
 * and only while the page is visible — activity is what the student does, never what a page does on
 * its own. Mount it once, where the signed-in app is.
 */
export function PresenceProvider({ children }: { children: ReactNode }) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [store] = useState(createPresenceStore);

  useEffect(() => {
    const stream = client.stream({
      path: STREAM_PATH,
      onEvent: ({ event, data }) => {
        let payload: unknown;
        try {
          payload = JSON.parse(data);
        } catch {
          log.warn("A presence event was not JSON: {event}", { event });
          return;
        }
        if (event === "presence_snapshot") {
          const parsed = presenceSnapshotSchema.safeParse(payload);
          if (parsed.success) applySnapshot(store, parsed.data);
          else log.warn("A presence snapshot was not in the expected shape");
        } else if (event === "picture") {
          const parsed = pictureChangeSchema.safeParse(payload);
          if (parsed.success) forgetPicture(queryClient, parsed.data);
          else log.warn("A picture change was not in the expected shape");
        } else if (event === "presence") {
          const parsed = presenceChangeSchema.safeParse(payload);
          if (parsed.success) applyChange(store, parsed.data);
          else log.warn("A presence change was not in the expected shape");
        } else {
          // The backend may add kinds; one this client does not know is ignored (§4.2 item 4).
          log.info("Ignored an unknown presence event: {event}", { event });
        }
      },
      onStatus: (status, error) => store.setState({ status, error }),
    });
    return () => stream.close();
  }, [client, queryClient, store]);

  useEffect(() => {
    let last = Number.NEGATIVE_INFINITY;
    const report = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - last < store.getState().activitySeconds * 1000) return;
      last = now;
      reportActivity(client).catch(() => {
        // Not retried, and already logged by the client. The interval stands even after a failure:
        // the next report waits for it like any other, so a struggling backend is not sent one per
        // keystroke.
      });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") report();
    };
    for (const type of ACTIVITY_EVENTS) {
      document.addEventListener(type, report, { passive: true, capture: true });
    }
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", report);
    if (document.hasFocus()) report();
    return () => {
      for (const type of ACTIVITY_EVENTS) {
        document.removeEventListener(type, report, { capture: true });
      }
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", report);
    };
  }, [client, store]);

  return <PresenceContext value={store}>{children}</PresenceContext>;
}

function usePresenceStore<T>(select: (state: PresenceStore) => T, fallback: T): T {
  const store = use(PresenceContext);
  // Read from an empty store where no provider is mounted, so a hook's order never changes.
  const [empty] = useState(createPresenceStore);
  const selected = useStore(store ?? empty, select);
  return store === null ? fallback : selected;
}

/**
 * A person's presence: the newest of what the stream has said and what a response carried
 * (`initial`, from a member list), or `initial` alone where no stream is open.
 */
export function usePresence(userId: string, initial?: Presence): Presence | undefined {
  const live = usePresenceStore((state) => state.people[userId], undefined);
  if (live === undefined) return initial;
  if (initial === undefined) return live;
  return newer(initial, live) ? live : initial;
}

/** Where the presence stream stands, and why it stopped if it did; `null` without a provider. */
export function usePresenceConnection(): { status: StreamStatus; error: ApiError | null } | null {
  const status = usePresenceStore((state) => state.status, null);
  const error = usePresenceStore((state) => state.error, null);
  return status === null ? null : { status, error };
}

/** The account's own mode, once the backend has said it. */
export function usePresenceMode(): PresenceMode | null {
  return usePresenceStore((state) => state.mode, null);
}

/**
 * Choosing how the student's presence is shown. Every session of theirs is told by the stream; this
 * page shows the answer at once.
 */
export function useSetPresenceMode(): {
  setMode: (mode: PresenceMode) => Promise<void>;
  pending: boolean;
} {
  const client = useApiClient();
  const store = use(PresenceContext);
  const { mutateAsync, isPending } = useMutation({
    mutationFn: (mode: PresenceMode) => setPresenceMode(client, mode),
    onSuccess: (answer) => {
      store?.setState({ mode: answer.mode });
    },
  });
  return {
    setMode: async (mode) => {
      await mutateAsync(mode);
    },
    pending: isPending,
  };
}
