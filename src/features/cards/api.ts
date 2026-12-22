import { z } from "../../lib/api/zod";
import type { ApiClient, Page } from "../../lib/api";

/**
 * Flashcards and quizzes, as `eulen-backend` serves them (`eulen/workspace/cards_router.py`;
 * 28-flashcards-architecture.md §6). Every count, due date and verdict here is the backend's: the app
 * never schedules a card or grades an answer (`CLAUDE.md` §1.1, F2, F3).
 */

const timestamp = z.iso.datetime({ offset: true });

/** A set's kind. Kept as a string: a kind this app has no words for is drawn as neither, not refused. */
export type SetKind = "flashcards" | "quiz";
/** A card's kind (`CardKind`). */
export type CardKind = "flashcard" | "multiple_choice" | "short_answer";

const sourceSchema = z.object({
  kind: z.string(),
  id: z.uuid(),
  thread_id: z.uuid().nullable().default(null),
});
export type SetSource = z.output<typeof sourceSchema>;

export const cardSetSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  kind: z.string(),
  created_by: z.string(),
  created_at: timestamp,
  card_count: z.number().int().nonnegative(),
  due_count: z.number().int().nonnegative(),
  new_count: z.number().int().nonnegative(),
  next_due_at: timestamp.nullable().default(null),
  last_reviewed_at: timestamp.nullable().default(null),
  source: sourceSchema.nullable().default(null),
  /** The catalogue course the set is filed under (46-courses.md), or null. */
  course_id: z.uuid().nullable().default(null),
});
export type CardSet = z.output<typeof cardSetSchema>;

const scheduleSchema = z.object({
  state: z.string(),
  due_at: timestamp.nullable().default(null),
  last_reviewed_at: timestamp.nullable().default(null),
  reps: z.number().int().nonnegative(),
  lapses: z.number().int().nonnegative(),
});
export type CardSchedule = z.output<typeof scheduleSchema>;

export const cardSchema = z.object({
  id: z.uuid(),
  kind: z.string(),
  prompt: z.string(),
  answer: z.string(),
  choices: z.array(z.string()).nullable().default(null),
  due: z.boolean(),
  schedule: scheduleSchema,
});
export type Card = z.output<typeof cardSchema>;

const cardResultSchema = z.object({
  card_id: z.uuid(),
  answer: z.string().nullable().default(null),
  correct: z.boolean(),
  confident: z.boolean().nullable().default(null),
  self_graded: z.boolean().default(false),
});
export type CardResult = z.output<typeof cardResultSchema>;

/** What an attempt covered: the whole set, a retake of one attempt's misses, or some of its cards. */
export type AttemptScope = "set" | "retake" | "cards";

export const attemptSchema = z.object({
  id: z.uuid(),
  card_set_id: z.uuid(),
  score: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  scope: z.string(),
  retake_of: z.uuid().nullable().default(null),
  created_at: timestamp,
  results: z.array(cardResultSchema).default([]),
});
export type Attempt = z.output<typeof attemptSchema>;

const attemptSummarySchema = z.object({
  id: z.uuid(),
  score: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  scope: z.string(),
  retake_of: z.uuid().nullable().default(null),
  created_at: timestamp,
});
export type AttemptSummary = z.output<typeof attemptSummarySchema>;

const dueEntrySchema = z.object({
  card_set_id: z.uuid(),
  card_set_title: z.string(),
  card_set_kind: z.string(),
  card: cardSchema,
});
export type DueEntry = z.output<typeof dueEntrySchema>;

const dueQueueSchema = z.object({
  cards: z.array(dueEntrySchema),
  total_due: z.number().int().nonnegative(),
  /** Cards never studied, which nothing schedules yet: counted apart from what is due. */
  total_new: z.number().int().nonnegative().default(0),
});
export type DueQueue = z.output<typeof dueQueueSchema>;

/** The cards to go through before an exam: coming due before it, then never started. */
const examCardsSchema = z.object({
  cards: z.array(dueEntrySchema),
  coming_due: z.number().int().nonnegative(),
  not_started: z.number().int().nonnegative(),
});
export type ExamCards = z.output<typeof examCardsSchema>;

const checkSchema = z.object({ correct: z.boolean(), expected: z.string() });
export type CheckResult = z.output<typeof checkSchema>;

/** One card's answer in a session, as it is sent (A §6.2). */
export interface Submitted {
  card_id: string;
  /** A quiz card's answer: the backend grades it. */
  answer?: string;
  /** A flashcard's verdict, or a short-answer override ("I had it right"). */
  correct?: boolean;
  /** `false` when the student marked it a guess; left out otherwise. */
  confident?: false;
}

/** A page of the list, as the app asks for it. */
export const PAGE_SIZE = 50;
/** How many due cards one review across sets takes at most. */
export const DUE_LIMIT = 50;
/** The backend's bounds on making a set (`card_generation.MAX_CARDS`, `MAX_CARD_TEXT_CHARACTERS`). */
export const MAX_GENERATED_CARDS = 50;
export const MAX_CARD_TEXT = 2_000;
export const MAX_WRITTEN_CARDS = 500;
export const MAX_TITLE = 300;

const opt = (signal: AbortSignal | undefined) => (signal === undefined ? {} : { signal });

/** Which sets a list holds: all of them, those made from one source, or those filed under one course. */
export type SetFilter = { source: { kind: string; id: string } } | { course: string } | null;

/** One page of the student's sets, newest first, narrowed by `filter`. */
export function listSets(
  client: ApiClient,
  cursor: string | null,
  filter: SetFilter,
  signal?: AbortSignal,
): Promise<Page<CardSet[]>> {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
  if (cursor !== null) params.set("cursor", cursor);
  if (filter !== null && "source" in filter) {
    params.set("source_kind", filter.source.kind);
    params.set("source_id", filter.source.id);
  }
  if (filter !== null && "course" in filter) params.set("course_id", filter.course);
  return client.requestPage({
    method: "GET",
    path: `/v1/card-sets?${params.toString()}`,
    schema: z.array(cardSetSchema),
    ...opt(signal),
  });
}

export function fetchSet(client: ApiClient, id: string, signal?: AbortSignal): Promise<CardSet> {
  return client.request({
    method: "GET",
    path: `/v1/card-sets/${encodeURIComponent(id)}`,
    schema: cardSetSchema,
    ...opt(signal),
  });
}

/** A set's cards in order, or only its due ones, soonest first. */
export function fetchCards(
  client: ApiClient,
  id: string,
  dueOnly: boolean,
  signal?: AbortSignal,
): Promise<Card[]> {
  return client.request({
    method: "GET",
    path: `/v1/card-sets/${encodeURIComponent(id)}/cards${dueOnly ? "?due=true" : ""}`,
    schema: z.array(cardSchema),
    ...opt(signal),
  });
}

export function fetchAttempts(
  client: ApiClient,
  id: string,
  signal?: AbortSignal,
): Promise<AttemptSummary[]> {
  return client.request({
    method: "GET",
    path: `/v1/card-sets/${encodeURIComponent(id)}/attempts`,
    schema: z.array(attemptSummarySchema),
    ...opt(signal),
  });
}

export function fetchAttempt(
  client: ApiClient,
  setId: string,
  attemptId: string,
  signal?: AbortSignal,
): Promise<Attempt> {
  return client.request({
    method: "GET",
    path: `/v1/card-sets/${encodeURIComponent(setId)}/attempts/${encodeURIComponent(attemptId)}`,
    schema: attemptSchema,
    ...opt(signal),
  });
}

/** The due cards across every set, or across the sets filed under one course. */
export function fetchDue(
  client: ApiClient,
  course: string | null,
  signal?: AbortSignal,
): Promise<DueQueue> {
  const params = new URLSearchParams({ limit: String(DUE_LIMIT) });
  if (course !== null) params.set("course_id", course);
  return client.request({
    method: "GET",
    path: `/v1/card-reviews/due?${params.toString()}`,
    schema: dueQueueSchema,
    ...opt(signal),
  });
}

/** The cards of an exam's course to review before it (46-courses.md §4.5). */
export function fetchExamCards(
  client: ApiClient,
  exam: string,
  signal?: AbortSignal,
): Promise<ExamCards> {
  return client.request({
    method: "GET",
    path: `/v1/card-reviews/exam/${encodeURIComponent(exam)}?limit=${String(DUE_LIMIT)}`,
    schema: examCardsSchema,
    ...opt(signal),
  });
}

/** Grades one quiz answer by the backend's rule, recording nothing (F3). Safe to repeat. */
export function checkAnswer(
  client: ApiClient,
  setId: string,
  cardId: string,
  answer: string,
  signal?: AbortSignal,
): Promise<CheckResult> {
  return client.request({
    method: "POST",
    path: `/v1/card-sets/${encodeURIComponent(setId)}/cards/${encodeURIComponent(cardId)}/check`,
    body: { answer },
    schema: checkSchema,
    // Recording nothing, a check is the same question asked again: retrying it is safe.
    idempotencyKey: crypto.randomUUID(),
    ...opt(signal),
  });
}

/** Saves a session over one set. `key` stays the same across the student's retries of one save. */
export function submitAttempt(
  client: ApiClient,
  setId: string,
  body: { results: Submitted[]; scope?: "cards"; retake_of?: string },
  key: string,
): Promise<Attempt> {
  return client.request({
    method: "POST",
    path: `/v1/card-sets/${encodeURIComponent(setId)}/attempts`,
    body,
    schema: attemptSchema,
    idempotencyKey: key,
  });
}

/** Saves a session over due cards from several sets: one attempt per set, together or not at all. */
export function submitReview(
  client: ApiClient,
  results: Submitted[],
  key: string,
): Promise<Attempt[]> {
  return client
    .request({
      method: "POST",
      path: "/v1/card-reviews",
      body: { results },
      schema: z.object({ attempts: z.array(attemptSchema) }),
      idempotencyKey: key,
    })
    .then((answer) => answer.attempts);
}

export interface GenerateRequest {
  source: "library_item" | "message" | "document";
  source_id: string;
  kind: SetKind;
  count: number;
  title?: string;
  /** The course the new set is filed under. */
  course_id?: string;
}

/** Makes a set from the student's material: one model call, made once per `key` however often it is sent. */
export function generateSet(
  client: ApiClient,
  request: GenerateRequest,
  key: string,
  signal?: AbortSignal,
): Promise<CardSet> {
  return client.request({
    method: "POST",
    path: "/v1/card-sets/generate",
    body: request,
    schema: cardSetSchema,
    idempotencyKey: key,
    ...opt(signal),
  });
}

export function createSet(
  client: ApiClient,
  body: {
    title: string;
    kind: "flashcards";
    cards: { kind: "flashcard"; prompt: string; answer: string }[];
    course_id?: string;
  },
  key: string,
): Promise<CardSet> {
  return client.request({
    method: "POST",
    path: "/v1/card-sets",
    body,
    schema: cardSetSchema,
    idempotencyKey: key,
  });
}

/** Files a set under a course, or (null) takes it out of the one it is in. */
export function fileSet(client: ApiClient, id: string, course: string | null): Promise<CardSet> {
  return client.request({
    method: "PATCH",
    path: `/v1/card-sets/${encodeURIComponent(id)}`,
    body: { course_id: course },
    schema: cardSetSchema,
  });
}

export function deleteSet(client: ApiClient, id: string): Promise<void> {
  return client.request({
    method: "DELETE",
    path: `/v1/card-sets/${encodeURIComponent(id)}`,
    schema: z.undefined(),
  });
}
