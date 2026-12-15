import type { StreamStatus } from "../../lib/api/sse";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import type { PositionedStep, TrailState } from "./reducer";

/**
 * The state of the long jobs followed in this tab (`follow.ts`), apart from the code that follows them:
 * the conversation reads it to hand a revealed answer over to its stored message (20-chat.md §20, §21),
 * and that must not bring a trail's schemas and stream into its own chunk. One store per kind of job
 * (Deep research, Council), each made here.
 */

/** How a followed job ended on its stream. */
export type RunOutcome =
  { kind: "done"; messageId: string } | { kind: "stopped" } | { kind: "failed" };

export interface FollowedRun<Step extends PositionedStep> {
  /** The trail, once its read has answered; null before. */
  trail: TrailState<Step> | null;
  /** The answer's words as they arrived (joined, they are the stored message's content). */
  report: string;
  /** When the answer began to be revealed (`performance.now()`), or null before any of it arrived. */
  revealFrom: number | null;
  /** How long the reveal takes, in ms: 0 when motion is reduced or the page is hidden. */
  revealFor: number;
  /** The reveal has ended: the stored message may take over. */
  revealed: boolean;
  outcome: RunOutcome | null;
  /** The stream's connection. */
  connection: StreamStatus;
  /**
   * The trail cannot be followed here (the read or the stream was refused for good): the job is shown
   * as its progress only, as a member watching it sees it.
   */
  unavailable: boolean;
}

export interface FollowState<Step extends PositionedStep> {
  runs: Readonly<Record<string, FollowedRun<Step>>>;
}

export type FollowStoreApi<Step extends PositionedStep> = StoreApi<FollowState<Step>>;

/** A job just followed: nothing read yet. */
export function newRun<Step extends PositionedStep>(): FollowedRun<Step> {
  return {
    trail: null,
    report: "",
    revealFrom: null,
    revealFor: 0,
    revealed: false,
    outcome: null,
    connection: "connecting",
    unavailable: false,
  };
}

/** A store of followed jobs of one kind. */
export function createFollowStore<Step extends PositionedStep>(): FollowStoreApi<Step> {
  return createStore<FollowState<Step>>(() => ({ runs: {} }));
}

/** One followed job's state, or undefined while it is not followed. */
export function useFollowedRunIn<Step extends PositionedStep>(
  store: FollowStoreApi<Step>,
  id: string,
): FollowedRun<Step> | undefined {
  return useStore(store, ({ runs }) => runs[id]);
}

/** Every followed job's state in a store, by id. */
export function useFollowedRunsIn<Step extends PositionedStep>(
  store: FollowStoreApi<Step>,
): Readonly<Record<string, FollowedRun<Step>>> {
  return useStore(store, ({ runs }) => runs);
}
