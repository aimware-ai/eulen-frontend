import { RequestKey } from "../../lib/api";
import type { CouncilSession } from "../council/api";

/**
 * Asking Council from the composer (D40, 20-chat.md §21), apart from the composer so its rules are
 * tested on their own: a new chat gets its thread first, once; a Try again after a refusal reuses that
 * thread and the same request key, so it is never two threads or two sessions; and what follows a
 * start (the new chat's draft moving to its thread, the composer emptied, the thread shown) happens
 * only once the backend has taken the session.
 */

/** What one composer keeps across attempts: the request's key, and a thread made for a new chat. */
export interface ConveneState {
  request: RequestKey;
  /** A thread made for a session on the new chat that then failed to start: Try again uses it. */
  thread: string | null;
}

export function conveneState(): ConveneState {
  return { request: new RequestKey(), thread: null };
}

export interface ConveneSteps {
  createThread: () => Promise<{ id: string }>;
  start: (
    threadId: string,
    input: { question: string; skills: readonly string[] },
    idempotencyKey: string,
  ) => Promise<CouncilSession>;
  /** The backend took it: `newChat` when the thread was made for it here. */
  onStarted: (threadId: string, session: CouncilSession, newChat: boolean) => void;
}

/** Asks Council in `threadId`, or in a new thread for a new chat (null). Rejects as the backend did. */
export async function conveneCouncil(
  state: ConveneState,
  steps: ConveneSteps,
  threadId: string | null,
  input: { question: string; skills: readonly string[] },
): Promise<CouncilSession> {
  const key = state.request.for(JSON.stringify([threadId, input.question, input.skills]));
  try {
    let id = threadId ?? state.thread;
    if (id === null) {
      id = (await steps.createThread()).id;
      state.thread = id;
    }
    const session = await steps.start(id, input, key);
    state.request.done();
    state.thread = null;
    steps.onStarted(id, session, threadId === null);
    return session;
  } catch (error) {
    state.request.failed(error);
    throw error;
  }
}
