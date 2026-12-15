import { useEffect, useRef } from "react";
import {
  type ApiClient,
  ApiError,
  BACKGROUND_ROUNDS,
  backgroundDelay,
  isAbortError,
  isRetryable,
  useApiClient,
} from "../../lib/api";
import { z } from "../../lib/api/zod";
import { logger } from "../../lib/log/log";
import { prefersReducedMotion } from "../../lib/motion/reduced-motion";
import { applyResetEvent, applyStepEvent, EMPTY_TRAIL, fetchTrail, fromSnapshot } from "./trail";
import { type FollowedRun, followed as store, NEW_RUN, type RunOutcome } from "./follow-store";

export type { FollowedRun, RunOutcome } from "./follow-store";

/**
 * Following a Deep research run its student started (20-chat.md §20): read its trail so far, then
 * its own stream from the beginning, ignoring what the read already holds (the backend's resume
 * protocol, `GET /v1/deep-research/{id}/trail`), until it ends. The report arrives on that stream as
 * `delta`s, all at once, right before `done`; it is revealed calmly here, then the thread's stored
 * message takes its place.
 *
 * The state lives in a store, not in the row that draws it: the conversation is virtualized, so a row
 * scrolled out of view is unmounted, and the run must go on being followed and revealed meanwhile.
 */

const log = logger("research", "follow");

/** The fewest and most milliseconds a report takes to appear, and its pace in between. */
const REVEAL_MIN_MS = 1_200;
const REVEAL_MAX_MS = 4_000;
const REVEAL_MS_PER_CHARACTER = 0.35;

/**
 * How long a report of `length` characters takes to appear: about as long as reading its first lines,
 * never long enough to keep the student waiting for words that are already here. Instant when motion is
 * reduced, or when nobody is looking.
 */
export function revealDuration(length: number, reduced: boolean, hidden: boolean): number {
  if (reduced || hidden) return 0;
  return Math.round(
    Math.min(REVEAL_MAX_MS, Math.max(REVEAL_MIN_MS, length * REVEAL_MS_PER_CHARACTER)),
  );
}

/**
 * The part of `text` shown `elapsed` ms into a reveal of `duration` ms: a share of it by time, ended at
 * a word's end, so a word is never cut (Arabic letters stay joined) and the renderer is never handed half
 * a markdown token more often than a stream would hand it one.
 */
export function revealedText(text: string, elapsed: number, duration: number): string {
  if (duration <= 0 || elapsed >= duration) return text;
  const share = Math.max(0, elapsed) / duration;
  const end = Math.floor(text.length * share);
  if (end >= text.length) return text;
  const space = text.lastIndexOf(" ", end);
  const newline = text.lastIndexOf("\n", end);
  return text.slice(0, Math.max(space, newline, 0));
}

const doneSchema = z.object({ message_id: z.uuid() });
const deltaSchema = z.object({ text: z.string() });
const errorSchema = z.object({ code: z.string() });

const TERMINAL: ReadonlySet<string> = new Set(["done", "stopped", "error", "withdrawn"]);

function set(runId: string, change: (run: FollowedRun) => FollowedRun) {
  store.setState(({ runs }) => {
    const run = runs[runId];
    return run === undefined ? { runs } : { runs: { ...runs, [runId]: change(run) } };
  });
}

function parse(data: string): unknown {
  try {
    return JSON.parse(data);
  } catch {
    return undefined;
  }
}

/** Follows one run until it ends or `close()`; its state is in the store under its id. */
function follow(client: ApiClient, runId: string): () => void {
  const controller = new AbortController();
  let stream: { close(): void } | null = null;
  let revealTimer: number | undefined;
  /** Before the read answers, a step the stream already has would be lost: the stream waits for it. */
  store.setState(({ runs }) => ({ runs: { ...runs, [runId]: NEW_RUN } }));

  const finishReveal = () => set(runId, (run) => ({ ...run, revealed: true }));

  const end = (outcome: RunOutcome) => {
    set(runId, (run) => ({ ...run, outcome }));
    const run = store.getState().runs[runId];
    if (run === undefined) return;
    if (outcome.kind !== "done" || run.revealFrom === null) {
      finishReveal();
      return;
    }
    const left = run.revealFrom + run.revealFor - performance.now();
    if (left <= 0) finishReveal();
    else revealTimer = window.setTimeout(finishReveal, left);
  };

  /**
   * A position the stream skipped (a step that was never published): the trail is read again and
   * followed on from there, as the backend's resume protocol says. One read at a time.
   */
  let rereading = false;
  const rereadIfStale = () => {
    if (rereading || store.getState().runs[runId]?.trail?.stale !== true) return;
    rereading = true;
    fetchTrail(client, runId, controller.signal)
      .then(
        (snapshot) => set(runId, (run) => ({ ...run, trail: fromSnapshot(snapshot) })),
        (error: unknown) => {
          if (isAbortError(error) || controller.signal.aborted) return;
          // The steps held stay shown; the next skipped position asks again.
          set(runId, (run) =>
            run.trail === null ? run : { ...run, trail: { ...run.trail, stale: false } },
          );
          log.info("A research run's trail could not be read again");
        },
      )
      .finally(() => {
        rereading = false;
      });
  };

  const onEvent = (event: string, data: string) => {
    switch (event) {
      case "research_trail":
        set(runId, (run) => ({
          ...run,
          trail: applyStepEvent(run.trail ?? EMPTY_TRAIL, parse(data)),
        }));
        rereadIfStale();
        return;
      case "research_trail_reset":
        set(runId, (run) => ({
          ...run,
          trail: applyResetEvent(run.trail ?? EMPTY_TRAIL, parse(data)),
        }));
        rereadIfStale();
        return;
      case "delta": {
        const read = deltaSchema.safeParse(parse(data));
        if (!read.success) {
          log.warn("A research report fragment was not in the expected shape");
          return;
        }
        set(runId, (run) => {
          const report = run.report + read.data.text;
          const revealFrom = run.revealFrom ?? performance.now();
          return {
            ...run,
            report,
            revealFrom,
            revealFor: revealDuration(
              report.length,
              prefersReducedMotion(),
              document.visibilityState === "hidden",
            ),
          };
        });
        return;
      }
      case "done": {
        const read = doneSchema.safeParse(parse(data));
        if (!read.success) {
          log.warn("A research run's end was not in the expected shape");
          end({ kind: "failed", code: "invalid_response" });
          return;
        }
        end({ kind: "done", messageId: read.data.message_id });
        return;
      }
      case "stopped":
      case "withdrawn":
        end({ kind: "stopped" });
        return;
      case "error": {
        const read = errorSchema.safeParse(parse(data));
        end({ kind: "failed", code: read.success ? read.data.code : "unknown" });
        return;
      }
      case "research_progress":
        // The thread's activity stream carries it to the thread's reading (conversation.tsx).
        return;
      default:
        log.debug("Ignored a research run event: {event}", { event });
    }
  };

  /**
   * Reads the trail, then follows the stream. A read that fails for a reason that can clear (no
   * connection, the server briefly unavailable) is tried again in the background, the run shown as
   * reconnecting meanwhile; one refused for good (not the reader's run, signed out) shows the run as
   * its progress only.
   */
  let failedRounds = 0;
  let retryTimer: number | undefined;
  const start = (): void => {
    fetchTrail(client, runId, controller.signal).then(
      (snapshot) => {
        if (controller.signal.aborted) return;
        set(runId, (run) => ({ ...run, trail: fromSnapshot(snapshot) }));
        stream = client.turnStream({
          // From the beginning, without `Last-Event-ID`: what the read holds is ignored by position.
          // A reconnection within this stream resumes after the last id it saw, as every stream does.
          target: () => ({
            method: "GET",
            path: `/v1/deep-research/${encodeURIComponent(runId)}/stream`,
          }),
          isTerminal: ({ event }) => TERMINAL.has(event),
          onEvent: ({ event, data }) => onEvent(event, data),
          onStatus: (status, error) => {
            set(runId, (run) => ({
              ...run,
              connection: status,
              unavailable: run.unavailable || (status === "closed" && error !== null),
            }));
          },
        });
      },
      (error: unknown) => {
        if (isAbortError(error) || controller.signal.aborted) return;
        log.info("A research run's trail could not be read: {kind}", {
          kind: error instanceof ApiError ? error.kind : "unknown",
        });
        if (isRetryable(error) && failedRounds < BACKGROUND_ROUNDS) {
          set(runId, (run) => ({ ...run, connection: "reconnecting" }));
          retryTimer = window.setTimeout(start, backgroundDelay(failedRounds));
          failedRounds += 1;
          return;
        }
        set(runId, (run) => ({ ...run, unavailable: true, connection: "closed" }));
      },
    );
  };
  start();

  return () => {
    controller.abort();
    window.clearTimeout(retryTimer);
    stream?.close();
    window.clearTimeout(revealTimer);
    store.setState(({ runs }) => {
      const { [runId]: _closed, ...rest } = runs;
      return { runs: rest };
    });
  };
}

const followers = new Map<string, () => void>();

/**
 * Follows each of these runs while the component that asks is mounted: a run that leaves the list
 * stops being followed, and its state goes with it. A run already being followed is never followed
 * twice, which would replay its report.
 */
export function useFollowRuns(runIds: readonly string[]): void {
  const client = useApiClient();
  const key = runIds.toSorted().join(",");
  /** The runs this component follows: a change of the list touches only the runs that changed. */
  const mine = useRef(new Set<string>());
  useEffect(() => {
    const wanted = new Set(key === "" ? [] : key.split(","));
    for (const id of mine.current) {
      if (wanted.has(id)) continue;
      followers.get(id)?.();
      followers.delete(id);
      mine.current.delete(id);
    }
    for (const id of wanted) {
      if (followers.has(id)) continue;
      followers.set(id, follow(client, id));
      mine.current.add(id);
    }
  }, [client, key]);
  // Leaving stops following, never the run.
  useEffect(() => {
    const held = mine.current;
    return () => {
      for (const id of held) {
        followers.get(id)?.();
        followers.delete(id);
      }
      held.clear();
    };
  }, []);
}

/** For tests: the store, and a way to empty it. */
export const followStore = {
  get: () => store.getState(),
  set: (runs: Record<string, FollowedRun>) => store.setState({ runs }),
  reset: () => {
    for (const close of followers.values()) close();
    followers.clear();
    store.setState({ runs: {} });
  },
};
