import type { StreamStatus } from "../../lib/api/sse";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { TrailState } from "./trail";

/**
 * The state of the Deep research runs followed in this tab (`follow.ts`), apart from the code that
 * follows them: the conversation reads it to hand a revealed report over to its stored message
 * (20-chat.md §20), and that must not bring the trail's schemas and stream into its own chunk.
 */

/** How a followed run ended on its stream. */
export type RunOutcome =
  { kind: "done"; messageId: string } | { kind: "stopped" } | { kind: "failed" };

export interface FollowedRun {
  /** The trail, once its read has answered; null before. */
  trail: TrailState | null;
  /** The report's words as they arrived (joined, they are the stored message's content). */
  report: string;
  /** When the report began to be revealed (`performance.now()`), or null before any of it arrived. */
  revealFrom: number | null;
  /** How long the reveal takes, in ms: 0 when motion is reduced or the page is hidden. */
  revealFor: number;
  /** The reveal has ended: the stored message may take over. */
  revealed: boolean;
  outcome: RunOutcome | null;
  /** The stream's connection. */
  connection: StreamStatus;
  /**
   * The trail cannot be followed here (the read or the stream was refused for good): the run is shown
   * as its progress only, as a member watching it sees it.
   */
  unavailable: boolean;
}

export interface FollowStore {
  runs: Readonly<Record<string, FollowedRun>>;
}

export const followed = createStore<FollowStore>(() => ({ runs: {} }));

export const NEW_RUN: FollowedRun = {
  trail: null,
  report: "",
  revealFrom: null,
  revealFor: 0,
  revealed: false,
  outcome: null,
  connection: "connecting",
  unavailable: false,
};

/** One followed run's state, or undefined while it is not followed. */
export function useFollowedRun(runId: string): FollowedRun | undefined {
  return useStore(followed, ({ runs }) => runs[runId]);
}

/** Every followed run's state, by id. */
export function useFollowedRuns(): Readonly<Record<string, FollowedRun>> {
  return useStore(followed, ({ runs }) => runs);
}

/**
 * Runs whose card held focus when it handed over to its stored report: the report's trail takes focus
 * on the same control once drawn, so it is not lost to the page (WCAG 2.4.3).
 */
export const focusAtHandOver = new Set<string>();
