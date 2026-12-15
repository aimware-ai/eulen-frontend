import {
  createFollowStore,
  type FollowedRun,
  useFollowedRunIn,
  useFollowedRunsIn,
} from "../run-trail/follow-store";
import type { CouncilStep } from "./trail";

/**
 * The state of the Council sessions followed in this tab (`follow.ts`), apart from the code that
 * follows them: the conversation reads it to hand a revealed answer over to its stored message
 * (20-chat.md §21) without bringing the trail's schemas and stream into its own chunk.
 */

export type FollowedSession = FollowedRun<CouncilStep>;

export const followedSessions = createFollowStore<CouncilStep>();

/** One followed session's state, or undefined while it is not followed. */
export function useFollowedSession(sessionId: string): FollowedSession | undefined {
  return useFollowedRunIn(followedSessions, sessionId);
}

/** Every followed session's state, by id. */
export function useFollowedSessions(): Readonly<Record<string, FollowedSession>> {
  return useFollowedRunsIn(followedSessions);
}

/**
 * Sessions whose card held focus when it handed over to its stored answer: the answer's trail takes
 * focus on the same control once drawn, so it is not lost to the page (WCAG 2.4.3).
 */
export const sessionFocusAtHandOver = new Set<string>();
