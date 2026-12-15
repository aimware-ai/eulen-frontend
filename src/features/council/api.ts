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

/**
 * A session as a thread lists those still waiting or working (`ThreadDetail.council_sessions`,
 * `CouncilSessionSummary`: no question, which is its student's alone) and as starting or cancelling
 * one answers (`CouncilResponse`, with its question).
 */
export const councilSessionSchema = z.object({
  id: z.uuid(),
  thread_id: z.uuid().nullable().default(null),
  /** Who started it; only they may follow its trail and stop it. */
  user_id: z.uuid().nullable().default(null),
  status: z.string(),
  /** The student's question: on their own reads only, never on the thread's list. */
  question: z.string().nullable().default(null),
  /** The answer in the thread, once delivered. */
  message_id: z.uuid().nullable().default(null),
  cancel_requested: z.boolean().default(false),
  /** When it was asked. */
  created_at: z.iso.datetime({ offset: true }).nullish(),
});
export type CouncilSession = z.output<typeof councilSessionSchema>;

/** `council_progress` on a thread's activity stream: a session started or ended. */
export const councilProgressSchema = z.object({
  session_id: z.uuid(),
  status: z.string(),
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
 * Starts a session in a thread on the student's question (`POST /v1/threads/{id}/council`). The key
 * makes a repeat of this request the same session, so it may be retried.
 */
export function startCouncil(
  client: ApiClient,
  threadId: string,
  input: { question: string; skills: readonly string[] },
  idempotencyKey: string,
): Promise<CouncilSession> {
  return client.request({
    method: "POST",
    path: `/v1/threads/${encodeURIComponent(threadId)}/council`,
    body: { question: input.question, skills: input.skills },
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

/**
 * The cache of a session's whole read (`GET /v1/council/sessions/{id}`): its question, and its views'
 * full takes once it has ended. Here, not with the read, so starting a session can seed it.
 */
export function detailKey(sessionId: string) {
  return ["council", "detail", sessionId] as const;
}

/** The session's own stream: its trail, then its answer, then its end. */
export function councilStreamPath(sessionId: string): string {
  return `${sessionPath(sessionId)}/stream`;
}

/** The session's trail so far. */
export function councilTrailPath(sessionId: string): string {
  return `${sessionPath(sessionId)}/trail`;
}
