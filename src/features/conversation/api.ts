import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";
import { type Usage, usageSchema } from "../capabilities/api";
import { councilSessionSchema } from "../council/api";
import { researchRunSchema } from "../research/api";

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
  /** Its paper is known to have been retracted. False says nothing about it. */
  source_retracted: z.boolean().default(false),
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
 * `MessageAttachmentResponse`: a file a message carries. `error_reason` reaches the file's owner alone;
 * `ingest_status` is a string, since the backend may add states.
 */
export const messageAttachmentSchema = z.object({
  id: z.uuid(),
  filename: z.string(),
  mime: z.string(),
  bytes: z.number().int().nonnegative(),
  ingest_status: z.string(),
  page_count: z.number().int().nullable(),
  error_reason: z.string().nullable(),
});
export type MessageAttachment = z.output<typeof messageAttachmentSchema>;

/**
 * `AnswerFeedbackResponse`: the reader's own rating of one answer (20-chat.md §18). `reasons` holds
 * eulen-backend `FeedbackReason` values; the list may grow, so one this client does not know is kept
 * and shown as nothing.
 */
export const answerFeedbackSchema = z.object({
  rating: z.enum(["helpful", "not_helpful"]),
  reasons: z.array(z.string()),
  note: z.string().nullable(),
  updated_at: timestamp,
});
export type AnswerFeedback = z.output<typeof answerFeedbackSchema>;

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
  /** The visible sibling before and after this one at its fork, to read that branch instead. */
  branch_previous_id: z.uuid().nullable().default(null),
  branch_next_id: z.uuid().nullable().default(null),
  attachments: z.array(messageAttachmentSchema).default([]),
  citations: z.array(citationSchema).default([]),
  citation_markers: z.array(citationMarkerSchema).default([]),
  diagrams: z.array(inlineDiagramSchema).default([]),
  skills: z.array(z.string()).default([]),
  /**
   * A report the student may export (a deep research write-up, or a task's result posted here), as
   * the backend recognises one for `POST /v1/exports`; null for any other message. A value added
   * later reads as a report too, so its export is still offered.
   */
  report: z.string().nullable().default(null),
  /**
   * The Deep research run that wrote this report, named to that run's own student alone, who may read
   * its trail (eulen-backend `MessageResponse.research_run_id`); null on every other message and for
   * every other reader, and absent from a backend before it.
   */
  research_run_id: z.uuid().nullable().default(null),
  /**
   * That run's question, as the student asked it, under the same rule (eulen-backend
   * `MessageResponse.research_query`): the report's folded run is drawn with it from the first frame,
   * before the run is read, so the report never moves.
   */
  research_query: z.string().nullable().default(null),
  /**
   * The Council session that wrote this answer, named to its own student alone, who may read its trail
   * (eulen-backend `MessageResponse.council_session_id`, D40); null on every other message and for
   * every other reader, and absent from a backend before it.
   */
  council_session_id: z.uuid().nullable().default(null),
  /** That session's question, as the student asked it, under the same rule (`council_question`). */
  council_question: z.string().nullable().default(null),
  /**
   * The reader's memory facts this answer drew on, as they read now (eulen-backend
   * `MessageResponse.memories`): only on an answer to the reader's own turn, only facts in its context
   * that its question touched; a fact since deleted is no longer named. Empty otherwise.
   */
  memories: z.array(z.object({ id: z.uuid(), content: z.string() })).default([]),
  /** The reader's own rating of this answer, or null: never anyone else's. */
  feedback: answerFeedbackSchema.nullable().default(null),
  /**
   * Up to three questions the student might ask next, written after the answer finished and
   * announced on the thread's activity (`follow_ups`). Shown under the newest answer only.
   */
  follow_ups: z.array(z.string()).default([]),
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
  /** When a message was last written into it: the thread list's order and its day groups. */
  last_activity_at: timestamp,
  /** The catalogue course the conversation is about (46-courses.md), or null. */
  course_id: z.uuid().nullable().default(null),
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
 * set once its answer has started, and with it the messages it wrote: `question_message_id`, the student's,
 * and `answer_message_id`, empty until the answer is stored. A regeneration's question is a new message
 * with the same words, not the one asked again.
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
  question_message_id: z.uuid().nullable().default(null),
  answer_message_id: z.uuid().nullable().default(null),
  skills: z.array(z.string()).default([]),
  refusal: refusalSchema.nullable(),
  /**
   * Where it waits because its author's usage window is full and they keep auto-resume on
   * (`users.auto_resume`), the instant it will start; null otherwise.
   */
  resume_at: timestamp.nullable().default(null),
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
  /** The thread's Deep research runs still waiting or working, oldest first. */
  research_runs: z.array(researchRunSchema).default([]),
  /** The thread's Council sessions still waiting or working, oldest first (D40). */
  council_sessions: z.array(councilSessionSchema).default([]),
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

/** The account's allowance after a turn (`UsageResponse`), sent to the turn's author alone. */
export type Budget = Usage;

function event<Kind extends string, Data extends z.ZodType>(kind: Kind, data: Data) {
  return z.object({ kind: z.literal(kind), data });
}

/** Each event a turn's stream carries: its kind, and the data that kind promises. */
const turnEventSchema = z.discriminatedUnion("kind", [
  event("accepted", z.object({ request: turnRequestSchema })),
  event(
    "waiting",
    z.object({ position: z.number().int().positive(), resume_at: timestamp.optional() }),
  ),
  event("queued", z.object({})),
  event("attachments_pending", z.object({ count: z.number().int().nonnegative() })),
  event("skills", z.object({ skills: z.array(z.string()) })),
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
  event("budget", usageSchema),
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
  scope?: TurnScope;
  attachment_ids?: string[];
  skills?: string[];
  mode?: TurnMode;
  /** The branch the message continues: the last message of the branch shown. Absent for the present. */
  through_message_id?: string;
}

/** `ScopeRequest`: what a turn is narrowed to (§10.6); a `course` names exactly one course. */
export interface TurnScope {
  kind: "library_item" | "attachment" | "document" | "course_context" | "course";
  ids: string[];
}

function withSignal(signal: AbortSignal | undefined) {
  return signal === undefined ? {} : { signal };
}

/** A page of the student's threads, most recently active first; with `course`, those filed under it. */
export function listThreads(
  client: ApiClient,
  cursor: string | null,
  signal?: AbortSignal,
  course: string | null = null,
): Promise<ThreadPage> {
  const params = new URLSearchParams();
  if (cursor !== null) params.set("cursor", cursor);
  if (course !== null) params.set("course_id", course);
  const query = params.toString() === "" ? "" : `?${params.toString()}`;
  return client.request({
    method: "GET",
    path: `/v1/threads${query}`,
    schema: threadPageSchema,
    ...withSignal(signal),
  });
}

/**
 * One thread along its active path, or along the branch through `throughMessageId` — a reading for this
 * reader alone, which changes nothing anyone else sees (W5).
 */
export function fetchThread(
  client: ApiClient,
  threadId: string,
  throughMessageId: string | null,
  signal?: AbortSignal,
): Promise<ThreadDetail> {
  const query =
    throughMessageId === null ? "" : `?through_message_id=${encodeURIComponent(throughMessageId)}`;
  return client.request({
    method: "GET",
    path: `/v1/threads/${encodeURIComponent(threadId)}${query}`,
    schema: threadDetailSchema,
    ...withSignal(signal),
  });
}

/**
 * Opens an empty thread, filed under a course where one is given. Not retried: a repeated `POST` would
 * open a second one.
 */
export function createThread(client: ApiClient, course: string | null = null): Promise<Thread> {
  return client.request({
    method: "POST",
    path: "/v1/threads",
    ...(course === null ? {} : { body: { course_id: course } }),
    schema: threadSchema,
  });
}

export function renameThread(client: ApiClient, threadId: string, title: string): Promise<Thread> {
  return client.request({
    method: "PATCH",
    path: `/v1/threads/${encodeURIComponent(threadId)}`,
    body: { title },
    schema: threadSchema,
  });
}

/** Files a conversation under a course, or (null) takes it out of the one it is in. */
export function fileThread(
  client: ApiClient,
  threadId: string,
  course: string | null,
): Promise<Thread> {
  return client.request({
    method: "PATCH",
    path: `/v1/threads/${encodeURIComponent(threadId)}`,
    body: { course_id: course },
    schema: threadSchema,
  });
}

/** Archives a thread: it leaves the student's list and is kept; `restoreThread` undoes it. */
export async function archiveThread(client: ApiClient, threadId: string): Promise<void> {
  await client.request({
    method: "DELETE",
    path: `/v1/threads/${encodeURIComponent(threadId)}`,
    schema: z.undefined(),
  });
}

/** Undoes an archive: the thread returns to the list in its own place. Idempotent. */
export function restoreThread(client: ApiClient, threadId: string): Promise<Thread> {
  return client.request({
    method: "POST",
    path: `/v1/threads/${encodeURIComponent(threadId)}/restore`,
    schema: threadSchema,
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

/** Rewords a submission that has not started, keeping its place. `turn_already_started` once it has. */
export function rewordTurnRequest(
  client: ApiClient,
  requestId: string,
  content: string,
): Promise<TurnRequest> {
  return client.request({
    method: "PATCH",
    path: `/v1/turn-requests/${encodeURIComponent(requestId)}`,
    body: { content },
    schema: turnRequestSchema,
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

/**
 * Hides a message for everyone in the thread. The student's message goes with Eulen's answers to it
 * (the exchange, founder decision 2026-12-07); `restoreMessage` undoes it. Idempotent.
 */
export async function deleteMessage(client: ApiClient, messageId: string): Promise<void> {
  await client.request({
    method: "DELETE",
    path: `/v1/messages/${encodeURIComponent(messageId)}`,
    schema: z.undefined(),
  });
}

/** Undoes `deleteMessage`: what that deletion hid comes back, and nothing hidden before it. */
export async function restoreMessage(client: ApiClient, messageId: string): Promise<void> {
  await client.request({
    method: "POST",
    path: `/v1/messages/${encodeURIComponent(messageId)}/restore`,
    schema: z.undefined(),
  });
}

/** What the student says about one answer: replaces any rating they gave it before, whole. */
export interface AnswerFeedbackInput {
  rating: AnswerFeedback["rating"];
  /** Only with `not_helpful`. */
  reasons: readonly string[];
  note: string | null;
}

/** Rates an answer (`PUT /v1/messages/{id}/feedback`) and resolves with the rating as stored. */
export async function putFeedback(
  client: ApiClient,
  messageId: string,
  input: AnswerFeedbackInput,
): Promise<AnswerFeedback> {
  return client.request({
    method: "PUT",
    path: `/v1/messages/${encodeURIComponent(messageId)}/feedback`,
    body: { rating: input.rating, reasons: input.reasons, note: input.note },
    schema: answerFeedbackSchema,
  });
}

/** Takes the reader's rating of an answer back. Idempotent. */
export async function deleteFeedback(client: ApiClient, messageId: string): Promise<void> {
  await client.request({
    method: "DELETE",
    path: `/v1/messages/${encodeURIComponent(messageId)}/feedback`,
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
