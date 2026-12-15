import {
  createFollowStore,
  type FollowedRun as SharedFollowedRun,
  newRun,
  useFollowedRunIn,
  useFollowedRunsIn,
} from "../run-trail/follow-store";
import type { TrailStep } from "./trail";

/**
 * The state of the Deep research runs followed in this tab (`follow.ts`), apart from the code that
 * follows them: the conversation reads it to hand a revealed report over to its stored message
 * (20-chat.md §20), and that must not bring the trail's schemas and stream into its own chunk. The
 * store's shape is shared with Council's (`features/run-trail/follow-store.ts`).
 */

export type { RunOutcome } from "../run-trail/follow-store";

export type FollowedRun = SharedFollowedRun<TrailStep>;

export const followed = createFollowStore<TrailStep>();

export const NEW_RUN: FollowedRun = newRun<TrailStep>();

/** One followed run's state, or undefined while it is not followed. */
export function useFollowedRun(runId: string): FollowedRun | undefined {
  return useFollowedRunIn(followed, runId);
}

/** Every followed run's state, by id. */
export function useFollowedRuns(): Readonly<Record<string, FollowedRun>> {
  return useFollowedRunsIn(followed);
}

/**
 * Runs whose card held focus when it handed over to its stored report: the report's trail takes focus
 * on the same control once drawn, so it is not lost to the page (WCAG 2.4.3).
 */
export const focusAtHandOver = new Set<string>();
