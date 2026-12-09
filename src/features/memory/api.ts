import { z } from "../../lib/api/zod";
import { ApiError, type ApiClient } from "../../lib/api";

/**
 * What a fact depends on (`eulen-backend` `eulen/memory/models.py`, `MemoryAnchor`, §11.7): nothing
 * (`general`), the student's university, their major, or both. Stated on a fact the student writes or
 * corrects, it ties the fact to the university and major their profile holds now.
 */
export const MEMORY_ANCHORS = ["general", "university", "major", "university_and_major"] as const;
export const memoryAnchorSchema = z.enum(MEMORY_ANCHORS);
export type MemoryAnchor = z.output<typeof memoryAnchorSchema>;

/**
 * One remembered fact, as the panel shows it (`eulen/memory/router.py`, `MemoryResponse`):
 * - `content`: the words Eulen is shown, the student's own or Eulen's, as written;
 * - `depends_on`, `university`, `major`: what it depends on, and those names in the account's language
 *   (`null` when it depends on neither, or the name is gone);
 * - `applies_now`: false while it depends on a university or major the student has left. It is kept,
 *   and applies again if they return (blueprint §5.10);
 * - `applies_to_every_answer`: whether every answer includes it (how answers should be shaped).
 */
export const memorySchema = z.object({
  id: z.uuid(),
  content: z.string(),
  category: z.string(),
  created_at: z.iso.datetime({ offset: true }),
  updated_at: z.iso.datetime({ offset: true }),
  depends_on: memoryAnchorSchema,
  university: z.string().nullable(),
  major: z.string().nullable(),
  applies_now: z.boolean(),
  applies_to_every_answer: z.boolean(),
});
export type Memory = z.output<typeof memorySchema>;

/**
 * `GET /v1/memories`: every fact Eulen holds, applied or set aside, most recently changed first, and
 * `limit`, how many it may hold (the same on every plan, eulen-backend §11.5).
 */
const memoryPageSchema = z.object({
  memories: z.array(memorySchema),
  limit: z.number().int().positive(),
});
export type MemoryPage = z.output<typeof memoryPageSchema>;

/** The most characters one fact may hold (`eulen/memory/models.py`, `MAX_FACT_LENGTH`). */
export const MAX_FACT_LENGTH = 500;

export function fetchMemories(client: ApiClient, signal?: AbortSignal): Promise<MemoryPage> {
  return client.request({
    method: "GET",
    path: "/v1/memories",
    schema: memoryPageSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

/**
 * A fact the student writes (`MemoryCreate`). Left out, `depends_on` is decided by the backend from the
 * fact's words. Not repeatable: sent twice, it is stored twice, so the client never retries it on an
 * unknown outcome. Refused `409 memory_full` at the limit, with the backend's own words.
 */
export interface NewMemory {
  content: string;
  depends_on?: MemoryAnchor;
  applies_to_every_answer?: boolean;
}

export function createMemory(client: ApiClient, memory: NewMemory): Promise<Memory> {
  return client.request({
    method: "POST",
    path: "/v1/memories",
    body: memory,
    schema: memorySchema,
  });
}

/** A correction (`MemoryPatch`): at least one field. Repeatable, since the body holds the values. */
export interface MemoryChange {
  content?: string;
  depends_on?: MemoryAnchor;
  applies_to_every_answer?: boolean;
}

export function updateMemory(
  client: ApiClient,
  id: string,
  change: MemoryChange,
  idempotencyKey: string,
): Promise<Memory> {
  return client.request({
    method: "PATCH",
    path: `/v1/memories/${encodeURIComponent(id)}`,
    body: change,
    schema: memorySchema,
    idempotencyKey,
  });
}

/**
 * Forgets a fact for good (`DELETE`, a real delete, blueprint §4.6): there is no restore. A fact the
 * backend no longer holds (`404`: forgotten already, from another tab, or by a retried attempt whose
 * first answer was lost) is the outcome asked for, so it resolves.
 */
export async function deleteMemory(client: ApiClient, id: string): Promise<void> {
  try {
    await client.request({
      method: "DELETE",
      path: `/v1/memories/${encodeURIComponent(id)}`,
      schema: z.undefined(),
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return;
    throw error;
  }
}
