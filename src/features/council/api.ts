import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";

/**
 * Council, as `eulen-backend` serves it (`eulen/agent/router.py`, `schemas.py`, `council.py`): a Chat
 * mode, as Deep research is (D40, 20-chat.md §21). A session starts from a thread and belongs to it; four
 * independent perspectives form their views, review each other's, and Eulen writes the answer, which is
 * delivered into the thread as an assistant message (`council_session_id`, `council_question`). It
 * runs in the background, is cancelled by its owner, and is followed by its own stream (`follow.ts`).
 */

/** `CouncilStatus`. Kept as a string where read, so a status the backend adds is not a failed read. */
export type CouncilStatus = "queued" | "running" | "completed" | "cancelled" | "failed";

/** `CouncilStage`, in the order a deliberation runs. */
export const STAGES = ["take", "review", "synthesis"] as const;
export type CouncilStage = (typeof STAGES)[number];

/** A stage the backend names, or null for one this client does not know. */
export function stageOf(value: string | null): CouncilStage | null {
  return STAGES.find((stage) => stage === value) ?? null;
}

/**
 * `CouncilResponse`, as a thread lists its sessions still waiting or working (`ThreadDetail
 * .council_sessions`) and as starting or cancelling one answers.
 */
export const councilSessionSchema = z.object({
  id: z.uuid(),
  thread_id: z.uuid().nullable().default(null),
  /** Who started it; only they may follow its trail and stop it. */
  user_id: z.uuid().nullable().default(null),
  status: z.string(),
  question: z.string(),
  /** The last stage whose work is all stored, or null before the first. */
  stage: z.string().nullable().default(null),
  /** The answer in the thread, once delivered. */
  message_id: z.uuid().nullable().default(null),
  cancel_requested: z.boolean().default(false),
});
export type CouncilSession = z.output<typeof councilSessionSchema>;

/** `council_progress` on a thread's activity stream: a stage finished, or the session ended. */
export const councilProgressSchema = z.object({
  session_id: z.uuid(),
  status: z.string(),
  stage: z.string().nullable().default(null),
  message_id: z.uuid().nullable().optional(),
});
export type CouncilProgress = z.output<typeof councilProgressSchema>;

/** Whether a session is still waiting or working. */
export function isActive(status: string): boolean {
  return status === "queued" || status === "running";
}

export function sessionPath(sessionId: string): string {
  return `/v1/council/sessions/${encodeURIComponent(sessionId)}`;
}

/**
 * Starts a session in a thread on the student's question. The key makes a repeat of this request the
 * same session, so it may be retried.
 */
export function startCouncil(
  client: ApiClient,
  threadId: string,
  input: { question: string; skills: readonly string[] },
  idempotencyKey: string,
): Promise<CouncilSession> {
  return client.request({
    method: "POST",
    path: "/v1/council/sessions",
    body: { question: input.question, thread_id: threadId, skills: input.skills },
    schema: councilSessionSchema,
    idempotencyKey,
  });
}

/** Asks a session to stop; it ends `cancelled` once it has. Its owner's alone. */
export function cancelCouncil(client: ApiClient, sessionId: string): Promise<CouncilSession> {
  return client.request({
    method: "POST",
    path: `${sessionPath(sessionId)}/cancel`,
    schema: councilSessionSchema,
  });
}

/** The session's own stream: its trail, then its answer, then its end. */
export function councilStreamPath(sessionId: string): string {
  return `${sessionPath(sessionId)}/stream`;
}

/** The session's trail so far. */
export function councilTrailPath(sessionId: string): string {
  return `${sessionPath(sessionId)}/trail`;
}
