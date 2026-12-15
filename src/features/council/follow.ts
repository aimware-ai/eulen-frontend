import { createFollower } from "../run-trail/follow";
import { councilStreamPath } from "./api";
import { followedSessions } from "./follow-store";
import { fetchTrail, readStep } from "./trail";

/**
 * Following a Council session its student started (20-chat.md §21): its trail read, then its own
 * stream from the beginning, with `council_trail` steps, until it ends; the
 * answer revealed, then handed to the thread's stored message. Deep research's engine
 * (`features/run-trail/follow.ts`), with Council's trail.
 */
const follower = createFollower({
  job: "council",
  store: followedSessions,
  fetchTrail,
  streamPath: councilStreamPath,
  readStep,
  stepEvent: "council_trail",
  // No reset: a session's steps are written with their work, so it never rewinds (eulen-backend #198).
});

/** Follows each of these sessions while the component that asks is mounted. */
export const useFollowSessions = follower.useFollowRuns;

/** For tests: the store, and a way to empty it. */
export const followSessionStore = follower.testing;
