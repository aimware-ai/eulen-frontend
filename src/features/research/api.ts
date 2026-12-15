import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";

/**
 * Deep research, as `eulen-backend` serves it (`eulen/agent/router.py`, `schemas.py`): a run started in
 * a thread after the student confirms its cost, its progress (rounds, never a total), and its end. Its
 * report arrives in the thread as an answer (`message_id`, 20-chat.md C16).
 */

/** `DeepResearchResponse`. Statuses are strings: `queued`, `running`, `completed`, `cancelled`, `failed`. */
export const researchRunSchema = z.object({
  id: z.uuid(),
  thread_id: z.uuid(),
  /** Who started it; only they may stop it. */
  user_id: z.uuid().nullable().default(null),
  status: z.string(),
  query: z.string(),
  batches_completed: z.number().int().nonnegative(),
  message_id: z.uuid().nullable(),
  cancel_requested: z.boolean().default(false),
  /** When it was asked for, where the backend says; else when it started (null while queued). */
  created_at: z.iso.datetime({ offset: true }).nullish(),
  started_at: z.iso.datetime({ offset: true }).nullish(),
});
export type ResearchRun = z.output<typeof researchRunSchema>;

/** Whether a run is still waiting or working. */
export function isActive(status: string): boolean {
  return status === "queued" || status === "running";
}

/** `research_progress` on a thread's activity stream: one round finished, or the run ended. */
export const researchProgressSchema = z.object({
  run_id: z.uuid(),
  batches_completed: z.number().int().nonnegative(),
  status: z.string(),
  message_id: z.uuid().optional(),
});
export type ResearchProgress = z.output<typeof researchProgressSchema>;

/**
 * Starts a run, the student having confirmed its cost (`confirmed: true`). The key makes a repeat of
 * this request the same run, so it may be retried.
 */
export function startResearch(
  client: ApiClient,
  threadId: string,
  input: { query: string; skills: readonly string[] },
  idempotencyKey: string,
): Promise<ResearchRun> {
  return client.request({
    method: "POST",
    path: `/v1/threads/${encodeURIComponent(threadId)}/deep-research`,
    body: { query: input.query, confirmed: true, skills: input.skills },
    schema: researchRunSchema,
    idempotencyKey,
  });
}

/** Asks a run to stop; it ends `cancelled` once it has. Its owner's alone. */
export function cancelResearch(client: ApiClient, runId: string): Promise<ResearchRun> {
  return client.request({
    method: "POST",
    path: `/v1/deep-research/${encodeURIComponent(runId)}/cancel`,
    schema: researchRunSchema,
  });
}
