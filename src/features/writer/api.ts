import { z } from "../../lib/api/zod";
import type { ApiClient, Page } from "../../lib/api";
import type { EditorKind } from "./kinds";

/**
 * The Writer, as `eulen-backend` serves it (`eulen/workspace/writer_router.py`;
 * 31-writer-architecture.md §6): documents, their revisions, and Eulen's suggestions, which wait for the
 * student's decision before anything changes. Every version number, revision and suggestion is the
 * backend's; the app never merges or attributes a change itself.
 */

const timestamp = z.iso.datetime({ offset: true });

function withSignal(signal: AbortSignal | undefined) {
  return signal === undefined ? {} : { signal };
}

export type { EditorKind } from "./kinds";

export const summarySchema = z.object({
  id: z.uuid(),
  kind: z.string(),
  title: z.string(),
  updated_at: timestamp,
  /** The course it is filed under (46-courses.md §4.3), or null. */
  course_id: z.uuid().nullable().default(null),
});
export type DocumentSummary = z.output<typeof summarySchema>;

/** `DocumentResponse`. `content` is parsed by kind where it is edited (`content.ts`). */
export const documentSchema = z.object({
  id: z.uuid(),
  kind: z.string(),
  title: z.string(),
  content: z.record(z.string(), z.unknown()),
  version: z.number().int().positive(),
  updated_at: timestamp,
  course_id: z.uuid().nullable().default(null),
  /**
   * The sources the content cites that are papers known to have been retracted, each by the id it is
   * cited by. Nothing is said of a source that is not here.
   */
  retracted_sources: z.array(z.uuid()).default([]),
});
export type WriterDocument = z.output<typeof documentSchema>;

/** `RevisionResponse`: who made it, when, its place in the history, and what it was. */
export const revisionSchema = z.object({
  id: z.uuid(),
  /** `user` or `assistant`. */
  origin: z.string(),
  created_at: timestamp,
  sequence: z.number().int().nonnegative(),
  /** For a change Eulen made: what the student asked for, in their words. */
  instruction: z.string().nullable().default(null),
  /** For a restore: the revision it brought back. */
  restored_from: z.uuid().nullable().default(null),
});
export type Revision = z.output<typeof revisionSchema>;

export const revisionDetailSchema = revisionSchema.extend({
  content: z.record(z.string(), z.unknown()),
});
export type RevisionDetail = z.output<typeof revisionDetailSchema>;

/**
 * Which part of a document a suggestion changes (eulen-backend `writer_content.EditTarget`): a
 * document's block, a deck's slide, a spreadsheet's range of up to 400 cells on one tab, or (null) the
 * whole document.
 */
export type EditTarget =
  | { type: "block"; index: number }
  | { type: "slide"; index: number }
  | { type: "sheet_range"; tab: string; range: string }
  | null;

/** `DraftProposalResponse`: a change Eulen suggests, which changes nothing until it is accepted. */
export const proposalSchema = z.object({
  id: z.uuid(),
  document_id: z.uuid(),
  /** `proposed` while it waits; `applied` or `discarded` once decided. */
  status: z.string(),
  instruction: z.string(),
  target: z.looseObject({ type: z.string() }).nullable().default(null),
  /** The version of the document it was written against: it can be accepted only onto that one. */
  base_version: z.number().int().positive(),
  content: z.record(z.string(), z.unknown()),
  created_at: timestamp,
});
export type Proposal = z.output<typeof proposalSchema>;

// ------------------------------------------------------------------------ Documents ---

/** What the list is narrowed to: words in a title, and a course. */
export interface DocumentsQuery {
  q: string;
  course: string | null;
}

export function listDocuments(
  client: ApiClient,
  { q, course }: DocumentsQuery,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<Page<DocumentSummary[]>> {
  const query = new URLSearchParams({ limit: "30" });
  if (q !== "") query.set("query", q);
  if (course !== null) query.set("course_id", course);
  if (cursor !== null) query.set("cursor", cursor);
  return client.requestPage({
    method: "GET",
    path: `/v1/documents?${query.toString()}`,
    schema: z.array(summarySchema),
    ...withSignal(signal),
  });
}

export function fetchDocument(
  client: ApiClient,
  id: string,
  signal?: AbortSignal,
): Promise<WriterDocument> {
  return client.request({
    method: "GET",
    path: `/v1/documents/${encodeURIComponent(id)}`,
    schema: documentSchema,
    ...withSignal(signal),
  });
}

/**
 * A new document of a kind, with its empty content (a document's no blocks, a spreadsheet's one empty
 * tab, a deck's one empty slide). The backend takes no key for this, so it is never retried by the
 * client: a lost answer is a failure the student sees and may repeat, never a second document made
 * silently.
 */
export function createDocument(
  client: ApiClient,
  kind: EditorKind,
  title: string,
  content: unknown,
  course: string | null = null,
): Promise<WriterDocument> {
  return client.request({
    method: "POST",
    path: "/v1/documents",
    body: { kind, title, content, ...(course === null ? {} : { course_id: course }) },
    schema: documentSchema,
  });
}

/**
 * Saves the content against the version it was edited from (`If-Match`): a version another tab or
 * device has moved past is refused `409 version_conflict`, never overwritten.
 */
export function saveContent(
  client: ApiClient,
  id: string,
  content: unknown,
  version: number,
): Promise<WriterDocument> {
  return client.request({
    method: "PATCH",
    path: `/v1/documents/${encodeURIComponent(id)}`,
    body: { content },
    ifMatch: String(version),
    schema: documentSchema,
  });
}

/** Renames a document. A title is not versioned: renaming never conflicts with an edit. */
export function renameDocument(
  client: ApiClient,
  id: string,
  title: string,
): Promise<WriterDocument> {
  return client.request({
    method: "PATCH",
    path: `/v1/documents/${encodeURIComponent(id)}`,
    body: { title },
    schema: documentSchema,
  });
}

/** Files a document under a course, or under none. It is in one at most. */
export function fileDocument(
  client: ApiClient,
  id: string,
  course: string | null,
): Promise<WriterDocument> {
  return client.request({
    method: "PATCH",
    path: `/v1/documents/${encodeURIComponent(id)}`,
    body: { course_id: course },
    schema: documentSchema,
  });
}

/** A new document with this one's content as it is saved now, and none of its history. */
export function copyDocument(
  client: ApiClient,
  id: string,
  title: string,
): Promise<WriterDocument> {
  return client.request({
    method: "POST",
    path: `/v1/documents/${encodeURIComponent(id)}/copy`,
    body: { title },
    schema: documentSchema,
  });
}

const removedSchema = summarySchema.extend({ deleted_at: timestamp });

/** The documents deleted and still kept, the last deleted first. */
export function listRemovedDocuments(client: ApiClient, signal?: AbortSignal) {
  return client.request({
    method: "GET",
    path: "/v1/documents/removed",
    schema: z.array(removedSchema),
    ...withSignal(signal),
  });
}

export function deleteDocument(client: ApiClient, id: string): Promise<void> {
  return client.request({
    method: "DELETE",
    path: `/v1/documents/${encodeURIComponent(id)}`,
    schema: z.undefined(),
  });
}

/** Brings a deleted document back, as it was (Undo). */
export function restoreDocument(client: ApiClient, id: string): Promise<WriterDocument> {
  return client.request({
    method: "POST",
    path: `/v1/documents/${encodeURIComponent(id)}/restore`,
    schema: documentSchema,
  });
}

// ------------------------------------------------------------------------ Revisions ---

export function listRevisions(
  client: ApiClient,
  id: string,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<Page<Revision[]>> {
  const query = new URLSearchParams({ limit: "50" });
  if (cursor !== null) query.set("cursor", cursor);
  return client.requestPage({
    method: "GET",
    path: `/v1/documents/${encodeURIComponent(id)}/revisions?${query.toString()}`,
    schema: z.array(revisionSchema),
    ...withSignal(signal),
  });
}

export function fetchRevision(
  client: ApiClient,
  documentId: string,
  revisionId: string,
  signal?: AbortSignal,
): Promise<RevisionDetail> {
  return client.request({
    method: "GET",
    path: `/v1/documents/${encodeURIComponent(documentId)}/revisions/${encodeURIComponent(revisionId)}`,
    schema: revisionDetailSchema,
    ...withSignal(signal),
  });
}

/** Restores an earlier revision, as a new one: nothing in the history is lost by it. */
export function revertTo(
  client: ApiClient,
  documentId: string,
  revisionId: string,
): Promise<WriterDocument> {
  return client.request({
    method: "POST",
    path: `/v1/documents/${encodeURIComponent(documentId)}/revisions/${encodeURIComponent(revisionId)}/revert`,
    schema: documentSchema,
  });
}

// ------------------------------------------------------------------------ Suggestions ---

/**
 * How long one attempt at a suggestion or at feedback may take: Eulen reads the document and writes
 * while the student waits, commonly for half a minute and longer for a long document.
 */
const ANSWER_TIMEOUT_MS = 180_000;

/**
 * Asks Eulen to suggest a change. One model call, charged once: the key is kept for every retry of
 * this ask, so a lost answer is fetched again rather than paid for twice.
 */
export function askForChange(
  client: ApiClient,
  documentId: string,
  ask: { instruction: string; target: EditTarget; sources: readonly string[] },
  idempotencyKey: string,
  signal: AbortSignal,
): Promise<Proposal> {
  return client.request({
    method: "POST",
    path: `/v1/documents/${encodeURIComponent(documentId)}/proposals`,
    body: {
      instruction: ask.instruction,
      target: ask.target,
      ...(ask.sources.length === 0 ? {} : { source_ids: ask.sources }),
    },
    idempotencyKey,
    timeoutMs: ANSWER_TIMEOUT_MS,
    schema: proposalSchema,
    signal,
  });
}

/** The document's suggestions still waiting for a decision, so a reload finds the one under review. */
export function listOpenProposals(
  client: ApiClient,
  documentId: string,
  signal?: AbortSignal,
): Promise<Proposal[]> {
  return client.request({
    method: "GET",
    path: `/v1/documents/${encodeURIComponent(documentId)}/proposals`,
    schema: z.array(proposalSchema),
    ...withSignal(signal),
  });
}

/**
 * Accepts a suggestion onto the version it was written for. With `content`, only some of its changes
 * were taken: the backend checks that nothing in it is neither the student's saved text nor Eulen's
 * suggestion before recording it as Eulen's change.
 */
export function acceptProposal(
  client: ApiClient,
  documentId: string,
  proposal: Proposal,
  content: unknown,
): Promise<WriterDocument> {
  return client.request({
    method: "POST",
    path: `/v1/documents/${encodeURIComponent(documentId)}/proposals/${encodeURIComponent(proposal.id)}/accept`,
    body: content === null || content === undefined ? {} : { content },
    ifMatch: String(proposal.base_version),
    schema: documentSchema,
  });
}

export function discardProposal(
  client: ApiClient,
  documentId: string,
  proposalId: string,
): Promise<void> {
  return client.request({
    method: "POST",
    path: `/v1/documents/${encodeURIComponent(documentId)}/proposals/${encodeURIComponent(proposalId)}/discard`,
    schema: z.undefined(),
  });
}

// ------------------------------------------------------------------------ Feedback ---

const levelSchema = z.enum(["beginning", "developing", "good", "strong"]);
export type FeedbackLevel = z.output<typeof levelSchema>;

const criterionSchema = z.object({
  name: z.string(),
  level: levelSchema,
  /** The level it had in the feedback this is compared with, or null. */
  earlier_level: levelSchema.nullable(),
  reason: z.string(),
  /** What was noticed, each with the document's own words it is about, where it quotes any. */
  points: z.array(z.object({ comment: z.string(), quote: z.string().nullable() })),
  next_step: z.string().nullable(),
  progress: z.string().nullable(),
});
export type Criterion = z.output<typeof criterionSchema>;

/** `FeedbackResponse`: what one reading of a document said. It changes nothing in it. */
export const feedbackSchema = z.object({
  id: z.uuid(),
  document_id: z.uuid(),
  /** The version it read. */
  version: z.number().int().positive(),
  instructions: z.string().nullable(),
  rubric_item_id: z.uuid().nullable(),
  rubric_title: z.string().nullable(),
  /** The earlier feedback its levels and progress are measured against, or null. */
  compared_with_id: z.uuid().nullable(),
  summary: z.string(),
  criteria: z.array(criterionSchema),
  created_at: timestamp,
});
export type Feedback = z.output<typeof feedbackSchema>;

/** What the feedback goes by: the same twice, of a later version, is compared with the first. */
export interface FeedbackAsk {
  instructions: string | null;
  rubric_item_id: string | null;
}

/** Asks for feedback. One model call, charged once per key, as `askForChange`. */
export function giveFeedback(
  client: ApiClient,
  documentId: string,
  ask: FeedbackAsk,
  idempotencyKey: string,
): Promise<Feedback> {
  return client.request({
    method: "POST",
    path: `/v1/documents/${encodeURIComponent(documentId)}/feedback`,
    body: ask,
    idempotencyKey,
    timeoutMs: ANSWER_TIMEOUT_MS,
    schema: feedbackSchema,
  });
}

/** The feedback given on a document, the newest first. */
export function listFeedback(
  client: ApiClient,
  documentId: string,
  signal?: AbortSignal,
): Promise<Feedback[]> {
  return client.request({
    method: "GET",
    path: `/v1/documents/${encodeURIComponent(documentId)}/feedback`,
    schema: z.array(feedbackSchema),
    ...withSignal(signal),
  });
}
