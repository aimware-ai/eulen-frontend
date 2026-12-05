import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";

/**
 * Threads, messages and turns, as `eulen-backend` serves them (`eulen/chat/schemas.py`, `router.py`;
 * the stream events of `eulen/chat/streaming.py`). Every shape here is read from the backend's source;
 * an enum the backend may grow is parsed as a string where the client must not refuse a new value.
 */

const timestamp = z.iso.datetime({ offset: true });

/**
 * What a submission asks for. A response may name a kind this client does not know yet, so responses
 * carry it as a string.
 */
export type TurnKind = "send" | "edit" | "regenerate";

/** `queue` waits its turn; `steer` goes first, where the thread allows it. */
export type TurnMode = "queue" | "steer";

/** `CitationResponse`: one verified quote in an answer, and where in which document it is. */
export const citationSchema = z.object({
  id: z.uuid(),
  quote: z.string(),
  document_title: z.string(),
  page: z.number().int().nullable(),
  bbox: z.record(z.string(), z.number()).nullable(),
  char_start: z.number().int(),
  char_end: z.number().int(),
});
export type Citation = z.output<typeof citationSchema>;

/**
 * `CitationMarker`: where one citation marker (`[2, p. 14]`, or a run `[2]–[5]`) sits in an answer's
 * `content`, as a half-open range in UTF-16 code units (JavaScript string indices), and the verified
 * citations it names, in its own order. Markers the backend could not resolve are not listed.
 */
export const citationMarkerSchema = z.object({
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
  citation_ids: z.array(z.uuid()).min(1),
});
export type CitationMarker = z.output<typeof citationMarkerSchema>;

/** `InlineDiagram`: a diagram fence in an answer, and whether it can be drawn. */
export const inlineDiagramSchema = z.object({
  ordinal: z.number().int().nonnegative(),
  format: z.string(),
  status: z.string(),
  reason: z.string().nullable().optional(),
});
export type InlineDiagram = z.output<typeof inlineDiagramSchema>;

/**
 * `MessageResponse`. While a turn runs, the last message is its answer with `content` still empty;
 * the words arrive on the turn's stream and are written here when it finishes.
 */
export const messageSchema = z.object({
  id: z.uuid(),
  parent_message_id: z.uuid().nullable(),
  role: z.string(),
  author_user_id: z.uuid(),
  content: z.string(),
  reasoning_content: z.string().nullable(),
  stopped_by_user_id: z.uuid().nullable().optional(),
  branch_position: z.number().int().positive(),
  branch_total: z.number().int().positive(),
  citations: z.array(citationSchema).default([]),
  citation_markers: z.array(citationMarkerSchema).default([]),
  diagrams: z.array(inlineDiagramSchema).default([]),
  skills: z.array(z.string()).default([]),
  created_at: timestamp,
});
export type Message = z.output<typeof messageSchema>;

/** `ThreadResponse`. `title` is `null` until the thread is named. */
export const threadSchema = z.object({
  id: z.uuid(),
  title: z.string().nullable(),
  creator_user_id: z.uuid(),
  study_group_id: z.uuid().nullable(),
  snapshot_of_thread_id: z.uuid().nullable().optional(),
  snapshot_at: timestamp.nullable().optional(),
  archived_at: timestamp.nullable(),
  created_at: timestamp,
});
export type Thread = z.output<typeof threadSchema>;

/**
 * `ThreadPage`: the threads used most recently first. `next_cursor` is the server's own opaque token,
 * or null on the last page; it is passed back as it is to read the next page, and never read here
 * (eulen-backend #152 made it opaque, so it no longer parses as an instant).
 */
export const threadPageSchema = z.object({
  threads: z.array(threadSchema),
  next_cursor: z.string().min(1).nullable(),
});
export type ThreadPage = z.output<typeof threadPageSchema>;

/** `Refusal`: why a submission was not run. */
export const refusalSchema = z.object({
  code: z.string(),
  details: z.record(z.string(), z.unknown()).nullable().optional(),
});

/**
 * `TurnRequestResponse`: one submission. `position` counts from 1 while it waits; `generation_id` is
 * set once its answer has started.
 */
export const turnRequestSchema = z.object({
  id: z.uuid(),
  thread_id: z.uuid(),
  author_user_id: z.uuid(),
  kind: z.string(),
  mode: z.string(),
  status: z.string(),
  content: z.string(),
  position: z.number().int().positive().nullable(),
  generation_id: z.uuid().nullable(),
  skills: z.array(z.string()).default([]),
  refusal: refusalSchema.nullable(),
  created_at: timestamp,
});
export type TurnRequest = z.output<typeof turnRequestSchema>;

/** `TurnsSnapshot`: a thread's running turn and its queue, in the order they will run. */
export const turnsSnapshotSchema = z.object({
  running: turnRequestSchema.nullable(),
  queue: z.array(turnRequestSchema),
});
export type TurnsSnapshot = z.output<typeof turnsSnapshotSchema>;

/** `ThreadDetail`: the thread, its active path of messages, and its turns. */
export const threadDetailSchema = z.object({
  thread: threadSchema,
  messages: z.array(messageSchema),
  turns: turnsSnapshotSchema,
});
export type ThreadDetail = z.output<typeof threadDetailSchema>;

const generationSchema = z.object({
  id: z.uuid(),
  message_id: z.uuid(),
  status: z.string(),
  stopped_by_user_id: z.uuid().nullable().optional(),
  created_at: timestamp,
});

// --------------------------------------------------------------------------- stream events ---

/** The kinds after which a turn's stream has nothing more to say (`streaming.py` `TERMINAL`). */
export const TERMINAL_KINDS: ReadonlySet<string> = new Set([
  "done",
  "error",
  "stopped",
  "withdrawn",
]);

const remainingSchema = z.object({
  pool: z.string(),
  remaining_5h: z.string(),
  remaining_5d: z.string(),
  capacity_5h: z.string(),
  capacity_5d: z.string(),
  fraction_remaining: z.string(),
});

/** The account's allowance after a turn (`UsageResponse`), sent to the turn's author alone. */
const budgetSchema = z.object({
  general: remainingSchema,
  web_search: remainingSchema,
  overage_credits: z.string(),
  free_allowance: z.object({ session_used: z.boolean() }).nullable(),
});
export type Budget = z.output<typeof budgetSchema>;

function event<Kind extends string, Data extends z.ZodType>(kind: Kind, data: Data) {
  return z.object({ kind: z.literal(kind), data });
}

/** Each event a turn's stream carries: its kind, and the data that kind promises. */
const turnEventSchema = z.discriminatedUnion("kind", [
  event("accepted", z.object({ request: turnRequestSchema })),
  event("waiting", z.object({ position: z.number().int().positive() })),
  event("queued", z.object({})),
  event("attachments_pending", z.object({ count: z.number().int().nonnegative() })),
  event("skills", z.object({ skills: z.array(z.string()) })),
  event("course_context_missing", z.object({})),
  event("deep_research_suggested", z.object({})),
  event("grounding", z.object({ passage_count: z.number().int().nonnegative() })),
  event("delta", z.object({ text: z.string() })),
  event("reasoning", z.object({ text: z.string() })),
  event(
    "usage",
    z.object({
      input_tokens: z.number().int(),
      cached_input_tokens: z.number().int(),
      output_tokens: z.number().int(),
    }),
  ),
  event("diagrams", z.object({ diagrams: z.array(inlineDiagramSchema) })),
  event("budget", budgetSchema),
  event("done", z.object({ message_id: z.uuid() })),
  event("stopped", z.object({ message_id: z.string(), by: z.string() })),
  event(
    "error",
    z.object({ code: z.string(), details: z.record(z.string(), z.unknown()).optional() }),
  ),
  event("withdrawn", z.object({ code: z.string() })),
]);
export type TurnEvent = z.output<typeof turnEventSchema>;

const TURN_EVENT_KINDS: ReadonlySet<string> = new Set(
  turnEventSchema.options.map((option) => option.shape.kind.value),
);

/**
 * Reads one event of a turn's stream: its kind and its parsed data, `"unknown"` for a kind this client
 * does not know (the backend may add kinds, §4.2 item 4), or `"invalid"` for data not in the shape its
 * kind promises.
 */
export function readTurnEvent(kind: string, data: string): TurnEvent | "unknown" | "invalid" {
  if (!TURN_EVENT_KINDS.has(kind)) return "unknown";
  let payload: unknown;
  try {
    payload = JSON.parse(data);
  } catch {
    return "invalid";
  }
  const parsed = turnEventSchema.safeParse({ kind, data: payload });
  return parsed.success ? parsed.data : "invalid";
}

// ------------------------------------------------------------------------------- requests ---

/** What a new turn may carry beside its words (`TurnRequest`). */
export interface TurnInput {
  content: string;
  scope?: { kind: string; ids: string[] };
  attachment_ids?: string[];
  skills?: string[];
  mode?: TurnMode;
}

function withSignal(signal: AbortSignal | undefined) {
  return signal === undefined ? {} : { signal };
}

export function listThreads(
  client: ApiClient,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<ThreadPage> {
  const query = cursor === null ? "" : `?cursor=${encodeURIComponent(cursor)}`;
  return client.request({
    method: "GET",
    path: `/v1/threads${query}`,
    schema: threadPageSchema,
    ...withSignal(signal),
  });
}

export function fetchThread(
  client: ApiClient,
  threadId: string,
  signal?: AbortSignal,
): Promise<ThreadDetail> {
  return client.request({
    method: "GET",
    path: `/v1/threads/${encodeURIComponent(threadId)}`,
    schema: threadDetailSchema,
    ...withSignal(signal),
  });
}

/** Opens an empty thread. Not retried: a repeated `POST` would open a second one. */
export function createThread(client: ApiClient): Promise<Thread> {
  return client.request({ method: "POST", path: "/v1/threads", schema: threadSchema });
}

export function renameThread(client: ApiClient, threadId: string, title: string): Promise<Thread> {
  return client.request({
    method: "PATCH",
    path: `/v1/threads/${encodeURIComponent(threadId)}`,
    body: { title },
    schema: threadSchema,
  });
}

/** Removes a thread from the student's list. It stays readable at its own address. */
export async function deleteThread(client: ApiClient, threadId: string): Promise<void> {
  await client.request({
    method: "DELETE",
    path: `/v1/threads/${encodeURIComponent(threadId)}`,
    schema: z.undefined(),
  });
}

export function fetchTurnRequest(
  client: ApiClient,
  requestId: string,
  signal?: AbortSignal,
): Promise<TurnRequest> {
  return client.request({
    method: "GET",
    path: `/v1/turn-requests/${encodeURIComponent(requestId)}`,
    schema: turnRequestSchema,
    ...withSignal(signal),
  });
}

/** Takes back a submission that has not started. `turn_already_started` once it has. */
export async function withdrawTurnRequest(client: ApiClient, requestId: string): Promise<void> {
  await client.request({
    method: "DELETE",
    path: `/v1/turn-requests/${encodeURIComponent(requestId)}`,
    schema: z.undefined(),
  });
}

/** Stops an answer being written; its stream then ends with `stopped`. Harmless once it has ended. */
export async function cancelGeneration(client: ApiClient, generationId: string): Promise<void> {
  await client.request({
    method: "POST",
    path: `/v1/generations/${encodeURIComponent(generationId)}/cancel`,
    schema: generationSchema,
  });
}
