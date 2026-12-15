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
import { type FollowedRun, type FollowStoreApi, newRun, type RunOutcome } from "./follow-store";
import {
  applyReset,
  applyStep,
  emptyTrail,
  fromSnapshot,
  type PositionedStep,
  type StepReader,
} from "./reducer";
import { revealDuration } from "./reveal";

/**
 * Following a long job its student started (20-chat.md §20, §21): read its trail so far, then its own
 * stream from the beginning, ignoring what the read already holds (the backend's resume protocol), until
 * it ends. The answer arrives on that stream as `delta`s, all at once, right before `done`; it is
 * revealed calmly here, then the thread's stored message takes its place. Deep research and Council
 * each make one follower (`createFollower`), with their own trail, stream and store.
 *
 * The state lives in a store, not in the row that draws it: the conversation is virtualized, so a row
 * scrolled out of view is unmounted, and the job must go on being followed and revealed meanwhile.
 */

/** What makes one kind of job's follower. */
export interface FollowerConfig<Step extends PositionedStep> {
  /** The job's name in logs: `research`, `council`. */
  job: string;
  store: FollowStoreApi<Step>;
  /** Reads the job's trail so far. */
  fetchTrail: (
    client: ApiClient,
    id: string,
    signal: AbortSignal,
  ) => Promise<{ steps: readonly Step[]; lastSeq: number }>;
  /** The job's own stream. */
  streamPath: (id: string) => string;
  readStep: StepReader<Step>;
  /** The stream's event name for a step. */
  stepEvent: string;
  /**
   * Its event name for a reset (a resumed job redoing steps), where it has one: Council's steps are
   * written in the transaction that stores their work, so it never rewinds (eulen-backend #198).
   */
  resetEvent?: string | undefined;
  /** Events the stream carries that another part of the app reads: passed over quietly. */
  quiet?: ReadonlySet<string> | undefined;
}

/** An empty `message_id`: finished, its answer still to be delivered (`RunOutcome`). */
const doneSchema = z.object({ message_id: z.union([z.uuid(), z.literal("")]) });
const deltaSchema = z.object({ text: z.string() });
const errorSchema = z.object({ code: z.string() });

const TERMINAL: ReadonlySet<string> = new Set(["done", "stopped", "error", "withdrawn"]);

function parse(data: string): unknown {
  try {
    return JSON.parse(data);
  } catch {
    return undefined;
  }
}

/** A follower of one kind of job: the hook that follows them, and a way for tests to empty it. */
export function createFollower<Step extends PositionedStep>(config: FollowerConfig<Step>) {
  const { job, store } = config;
  const log = logger(job, "follow");
  type Run = FollowedRun<Step>;

  function set(runId: string, change: (run: Run) => Run) {
    store.setState(({ runs }) => {
      const run = runs[runId];
      return run === undefined ? { runs } : { runs: { ...runs, [runId]: change(run) } };
    });
  }

  /** Follows one run until it ends or `close()`; its state is in the store under its id. */
  function follow(client: ApiClient, runId: string): () => void {
    const controller = new AbortController();
    let stream: { close(): void } | null = null;
    let revealTimer: number | undefined;
    /** Before the read answers, a step the stream already has would be lost: the stream waits for it. */
    store.setState(({ runs }) => ({ runs: { ...runs, [runId]: newRun<Step>() } }));

    const finishReveal = () => set(runId, (run) => ({ ...run, revealed: true }));

    const end = (outcome: RunOutcome) => {
      set(runId, (run) => ({ ...run, outcome }));
      // The trail as stored, once more: a last step lost in a gap is never missing.
      reread(true);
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
     * Reading the trail again (#195, `DeepResearchTrailResponse`): after a position the stream skipped
     * (a step that was never published), and once when the run ends, so a last step lost in a gap (the
     * writing) is never missing. Steps and resets that arrive meanwhile are held, not dropped, then
     * applied in order by the same rule against the read's `last_seq`. One read at a time; a read
     * that fails for a reason that can clear is tried again in the background.
     */
    let rereading = false;
    let held: (readonly ["step" | "reset", unknown])[] = [];
    let rereadRounds = 0;
    let rereadTimer: number | undefined;

    const applyTrailEvent = (kind: "step" | "reset", payload: unknown): void => {
      if (rereading) {
        held.push([kind, payload]);
        return;
      }
      set(runId, (run) => ({
        ...run,
        trail:
          kind === "step"
            ? applyStep(config.readStep, run.trail ?? emptyTrail<Step>(), payload, job)
            : applyReset(run.trail ?? emptyTrail<Step>(), payload, job),
      }));
      if (store.getState().runs[runId]?.trail?.stale === true) reread();
    };

    const releaseHeld = () => {
      const waiting = held;
      held = [];
      for (const [kind, payload] of waiting) applyTrailEvent(kind, payload);
    };

    /** A read asked for while another was under way: the run's end's, made once that one settles. */
    let finalWanted = false;

    const rereadSettled = () => {
      rereading = false;
      rereadRounds = 0;
      if (finalWanted) {
        finalWanted = false;
        reread(true);
      }
    };

    const reread = (final = false): void => {
      if (rereading) {
        if (final) finalWanted = true;
        return;
      }
      rereading = true;
      config.fetchTrail(client, runId, controller.signal).then(
        (snapshot) => {
          if (controller.signal.aborted) return;
          // The read at the end holds every step: the trail may now stand as the stored answer's.
          set(runId, (run) => ({
            ...run,
            trail: fromSnapshot(snapshot),
            settled: run.settled || final,
          }));
          rereadSettled();
          releaseHeld();
        },
        (error: unknown) => {
          if (isAbortError(error) || controller.signal.aborted) return;
          if (isRetryable(error) && rereadRounds < BACKGROUND_ROUNDS) {
            rereadTimer = window.setTimeout(() => {
              rereading = false;
              reread(final);
            }, backgroundDelay(rereadRounds));
            rereadRounds += 1;
            return;
          }
          // The steps held so far stay shown; what came after the gap cannot be placed without the
          // read, and is let go rather than shown out of order.
          log.info("A {job} trail could not be read again", { job });
          held = [];
          set(runId, (run) =>
            run.trail === null ? run : { ...run, trail: { ...run.trail, stale: false } },
          );
          rereadSettled();
        },
      );
    };

    const onEvent = (event: string, data: string) => {
      if (event === config.stepEvent) {
        applyTrailEvent("step", parse(data));
        return;
      }
      if (event === config.resetEvent) {
        applyTrailEvent("reset", parse(data));
        return;
      }
      // Another part of the app reads it (Deep research's progress: the thread's activity stream).
      if (config.quiet?.has(event) === true) return;
      switch (event) {
        case "delta": {
          const read = deltaSchema.safeParse(parse(data));
          if (!read.success) {
            log.warn("A {job} answer fragment was not in the expected shape", { job });
            return;
          }
          let words = read.data.text;
          /** The replay's words differ from those shown: they are revealed from their start. */
          let differs = false;
          if (replayed !== null) {
            replayed += words;
            const shown = store.getState().runs[runId]?.report ?? "";
            // Still within what is shown: nothing changes.
            if (shown.startsWith(replayed)) return;
            // Past it, the words go on from where the reveal is. Other words than those shown are
            // revealed from the start, and the stored message takes over on `done`, as for any report
            // that differs from it (20-chat.md §20, T8).
            differs = !replayed.startsWith(shown);
            words = differs ? replayed : replayed.slice(shown.length);
            replayed = null;
          }
          set(runId, (run) => {
            const report = differs ? words : run.report + words;
            const revealFrom = (differs ? null : run.revealFrom) ?? performance.now();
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
            log.warn("A {job} end was not in the expected shape", { job });
            end({ kind: "failed" });
            return;
          }
          end({
            kind: "done",
            messageId: read.data.message_id === "" ? null : read.data.message_id,
          });
          return;
        }
        case "stopped":
        case "withdrawn":
          end({ kind: "stopped" });
          return;
        case "error": {
          const read = errorSchema.safeParse(parse(data));
          log.info("A {job} ended with an error: {code}", {
            job,
            code: read.success ? read.data.code : "unknown",
          });
          end({ kind: "failed" });
          return;
        }
        default:
          log.debug("Ignored a {job} event: {event}", { job, event });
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
    /** Connections of the stream lost for good in a row, for the backoff before following again. */
    let streamRounds = 0;
    let onlineAgain: (() => void) | null = null;

    /**
     * The report's words the stream has replayed since it was followed again, while they are still
     * within what is shown; null when not replaying.
     */
    let replayed: string | null = null;

    /**
     * The stream ended without the run's end, for a reason that can clear: follow again after a
     * backoff, or as soon as the device is back online, reading the trail first and the stream from
     * its start, whose replay carries the report again. What is shown of it stays: the replay's words
     * are matched against it and only what goes past it is added, revealed on from where it was.
     */
    const followAgain = () => {
      stream?.close();
      stream = null;
      replayed = "";
      set(runId, (run) => ({ ...run, connection: "reconnecting" }));
      const go = () => {
        window.clearTimeout(retryTimer);
        if (onlineAgain !== null) window.removeEventListener("online", onlineAgain);
        onlineAgain = null;
        start();
      };
      retryTimer = window.setTimeout(go, backgroundDelay(streamRounds));
      streamRounds += 1;
      onlineAgain = go;
      window.addEventListener("online", go, { once: true });
    };

    const start = (): void => {
      config.fetchTrail(client, runId, controller.signal).then(
        (snapshot) => {
          if (controller.signal.aborted) return;
          set(runId, (run) => ({ ...run, trail: fromSnapshot(snapshot) }));
          stream = client.turnStream({
            // From the beginning, without `Last-Event-ID`: what the read holds is ignored by position.
            // A reconnection within this stream resumes after the last id it saw, as every stream does.
            target: () => ({
              method: "GET",
              path: config.streamPath(runId),
            }),
            isTerminal: ({ event }) => TERMINAL.has(event),
            onEvent: ({ event, data }) => onEvent(event, data),
            onStatus: (status, error) => {
              if (status === "open") streamRounds = 0;
              const ended = store.getState().runs[runId]?.outcome != null;
              if (status === "closed" && error !== null && !ended && isRetryable(error)) {
                followAgain();
                return;
              }
              set(runId, (run) => ({
                ...run,
                connection: status,
                // Refused for good (not the reader's run, signed out): its progress only.
                unavailable: run.unavailable || (status === "closed" && error !== null),
              }));
            },
          });
        },
        (error: unknown) => {
          if (isAbortError(error) || controller.signal.aborted) return;
          log.info("A {job} trail could not be read: {kind}", {
            job,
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
      window.clearTimeout(rereadTimer);
      if (onlineAgain !== null) window.removeEventListener("online", onlineAgain);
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
  function useFollowRuns(runIds: readonly string[]): void {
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

  return {
    useFollowRuns,
    /** For tests: the store, and a way to empty it. */
    testing: {
      get: () => store.getState(),
      set: (runs: Record<string, Run>) => store.setState({ runs }),
      reset: () => {
        for (const close of followers.values()) close();
        followers.clear();
        store.setState({ runs: {} });
      },
    },
  };
}
