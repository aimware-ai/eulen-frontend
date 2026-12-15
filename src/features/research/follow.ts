import { createFollower } from "../run-trail/follow";
import { followed } from "./follow-store";
import { fetchTrail, readStep } from "./trail";

export type { FollowedRun, RunOutcome } from "./follow-store";
export { revealDuration, revealedText } from "../run-trail/reveal";

/**
 * Following a Deep research run its student started (20-chat.md §20): its trail read
 * (`GET /v1/deep-research/{id}/trail`), then its own stream from the beginning, with `research_trail`
 * steps and `research_trail_reset`s, until it ends; the report revealed, then handed to the thread's
 * stored message. The engine is shared with Council (`features/run-trail/follow.ts`).
 */
const follower = createFollower({
  job: "research",
  store: followed,
  fetchTrail,
  streamPath: (runId) => `/v1/deep-research/${encodeURIComponent(runId)}/stream`,
  readStep,
  stepEvent: "research_trail",
  resetEvent: "research_trail_reset",
  // The thread's activity stream carries it to the thread's reading (Conversation.tsx).
  quiet: new Set(["research_progress"]),
});

/**
 * Follows each of these runs while the component that asks is mounted: a run that leaves the list
 * stops being followed, and its state goes with it. A run already being followed is never followed
 * twice, which would replay its report.
 */
export const useFollowRuns = follower.useFollowRuns;

/** For tests: the store, and a way to empty it. */
export const followStore = follower.testing;
