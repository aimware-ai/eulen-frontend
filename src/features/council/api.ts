import { z } from "../../lib/api/zod";
import type { ApiClient, Page } from "../../lib/api";
import { inlineDiagramSchema } from "../conversation/api";

/**
 * Council, as `eulen-backend` serves it (`eulen/agent/router.py`, `schemas.py`, `council.py`;
 * 30-council-and-tasks.md §4): a question deliberated in three stages (independent takes, each take's
 * review of the others, one synthesis in Eulen's voice), started once per `Idempotency-Key`, read
 * whole, cancelled by its owner, and followed by its own stream and the account's `council_stage` event.
 */

const timestamp = z.iso.datetime({ offset: true });

/** `CouncilStatus`. Kept as a string where read, so a status the backend adds is not a failed read. */
export type CouncilStatus = "queued" | "running" | "completed" | "cancelled" | "failed";

/** `CouncilStage`, in the order a deliberation runs. */
export const STAGES = ["take", "review", "synthesis"] as const;
export type CouncilStage = (typeof STAGES)[number];

/** `CouncilTakeResponse`: one take, one review, or the synthesis (`position` 0, no `agent_role`). */
export const takeSchema = z.object({
  stage: z.string(),
  position: z.number().int().nonnegative(),
  agent_role: z.string().nullable(),
  content: z.string(),
  /** Each diagram block's judgment, as a chat answer's (`MessageResponse.diagrams`). */
  diagrams: z.array(inlineDiagramSchema).default([]),
});
export type CouncilTake = z.output<typeof takeSchema>;

/** `CouncilResponse`. */
export const sessionSchema = z.object({
  id: z.uuid(),
  question: z.string(),
  status: z.string(),
  takes: z.array(takeSchema).default([]),
  finished_at: timestamp.nullable(),
  created_at: timestamp.nullable().default(null),
  skills: z.array(z.string()).default([]),
  cancel_requested: z.boolean().default(false),
});
export type CouncilSession = z.output<typeof sessionSchema>;

/** `CouncilSessionSummary`: a past session as the list shows it. */
export const summarySchema = z.object({
  id: z.uuid(),
  question: z.string(),
  status: z.string(),
  created_at: timestamp,
  finished_at: timestamp.nullable(),
});
export type CouncilSummary = z.output<typeof summarySchema>;

const summariesSchema = z.array(summarySchema);

/** `council_stage` on the account's stream: one stage of one session has all its rows stored. */
export const stageEventSchema = z.object({ session_id: z.uuid(), stage: z.string() });

/** Whether a session is still waiting or working. */
export function isActive(status: string): boolean {
  return status === "queued" || status === "running";
}

/** A page of past sessions, as the list asks for it. */
export const PAGE_SIZE = 30;

export function listSessions(
  client: ApiClient,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<Page<CouncilSummary[]>> {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
  if (cursor !== null) params.set("cursor", cursor);
  return client.requestPage({
    method: "GET",
    path: `/v1/council/sessions?${params.toString()}`,
    schema: summariesSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

export function fetchSession(
  client: ApiClient,
  sessionId: string,
  signal?: AbortSignal,
): Promise<CouncilSession> {
  return client.request({
    method: "GET",
    path: `/v1/council/sessions/${encodeURIComponent(sessionId)}`,
    schema: sessionSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

/**
 * Starts a deliberation. The key makes a repeat of this request the same session, so a draft keeps one
 * key until the backend accepts it and Try again can never convene Council twice.
 */
export function startSession(
  client: ApiClient,
  input: { question: string; threadId: string | null; skills: readonly string[] },
  idempotencyKey: string,
): Promise<CouncilSession> {
  return client.request({
    method: "POST",
    path: "/v1/council/sessions",
    body: {
      question: input.question,
      ...(input.threadId === null ? {} : { thread_id: input.threadId }),
      skills: input.skills,
    },
    schema: sessionSchema,
    idempotencyKey,
  });
}

/** Asks a session to stop; it ends `cancelled` once the work has stopped and what ran is settled. */
export function cancelSession(client: ApiClient, sessionId: string): Promise<CouncilSession> {
  return client.request({
    method: "POST",
    path: `/v1/council/sessions/${encodeURIComponent(sessionId)}/cancel`,
    schema: sessionSchema,
  });
}

/** The session's own stream: its ending (`done`, `stopped`, `error`), resumable. */
export function sessionStreamPath(sessionId: string): string {
  return `/v1/council/sessions/${encodeURIComponent(sessionId)}/stream`;
}

/**
 * The last stage known to have finished, from what the rows stored prove and the latest `council_stage`
 * event this page received. Each take and review is stored the moment it completes (`council.py`), so a
 * take on record does not mean the stage is over; a review does (reviews start only once every take is
 * in), and the synthesis means every stage is. An event says a stage is over outright. `null` before the
 * first stage is known to be over.
 */
export function completedStage(
  session: Pick<CouncilSession, "takes">,
  announced: CouncilStage | null = null,
): CouncilStage | null {
  const stages = new Set(session.takes.map((take) => take.stage));
  let proven: CouncilStage | null = null;
  if (stages.has("synthesis")) proven = "synthesis";
  else if (stages.has("review")) proven = "take";
  if (announced === null) return proven;
  if (proven === null) return announced;
  return STAGES.indexOf(announced) > STAGES.indexOf(proven) ? announced : proven;
}

function isStage(value: string): value is CouncilStage {
  return (STAGES as readonly string[]).includes(value);
}

/** A stage's name as the backend sends it, or `null` for one this app does not know. */
export function stageOf(value: string): CouncilStage | null {
  return isStage(value) ? value : null;
}
