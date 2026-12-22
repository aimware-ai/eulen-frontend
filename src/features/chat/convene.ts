import { RequestKey } from "../../lib/api";
import type { CouncilSession } from "../council/api";
import { type MadeThread, type OpenThread, type RunThreadSteps, threadForRun } from "./run-thread";

/**
 * Asking Council from the composer (D40, 20-chat.md §21), apart from the composer so its rules are
 * tested on their own: a new chat gets its thread first, once; a Try again after a refusal reuses that
 * thread and the same request key, so it is never two threads or two sessions; and what follows a
 * start (the new chat's draft moving to its thread, the composer emptied, the thread shown) happens
 * only once the backend has taken the session.
 */

/** What one composer keeps across attempts: the request's key, and a thread made for a new chat. */
export interface ConveneState extends MadeThread {
  request: RequestKey;
}

export function conveneState(): ConveneState {
  return { request: new RequestKey(), made: null };
}

export interface ConveneSteps extends RunThreadSteps {
  start: (
    threadId: string,
    input: { question: string; skills: readonly string[] },
    idempotencyKey: string,
  ) => Promise<CouncilSession>;
  /** The backend took it: `newChat` when the thread was made for it here. */
  onStarted: (threadId: string, session: CouncilSession, newChat: boolean) => void;
}

/**
 * Asks Council in `open`, or in a new thread for a new chat (null), about `course` where one was chosen
 * for it (`courseOfRun`). Rejects as the backend did.
 */
export async function conveneCouncil(
  state: ConveneState,
  steps: ConveneSteps,
  open: OpenThread | null,
  input: { question: string; skills: readonly string[] },
  course: string | null,
): Promise<CouncilSession> {
  const key = state.request.for(
    JSON.stringify([open?.id ?? null, input.question, input.skills, course]),
  );
  try {
    const id = await threadForRun(state, steps, open, course);
    const session = await steps.start(id, input, key);
    state.request.done();
    state.made = null;
    steps.onStarted(id, session, open === null);
    return session;
  } catch (error) {
    state.request.failed(error);
    throw error;
  }
}
