import { z } from "../../lib/api/zod";
import type { ApiClient, Page } from "../../lib/api";
import { type ItemsQuery, KINDS_OF } from "./kinds";

/**
 * The Library, as `eulen-backend` serves it (`eulen/workspace/library_router.py`,
 * `reference_manager_router.py`; 25-library-architecture.md §7, §13). The client renders what these say
 * and recalculates none of it (`CLAUDE.md` §1.1).
 */

export {
  ITEM_KINDS,
  type ItemKind,
  type ItemsQuery,
  KIND_FILTERS,
  type KindFilter,
  KINDS_OF,
} from "./kinds";

const passageSchema = z.object({
  text: z.string(),
  page: z.number().int().nullable().default(null),
  source_title: z.string(),
  /** The student's own file the passage is from, while it can be read (F2); null otherwise. */
  source_file: z
    .object({ kind: z.enum(["library_item", "attachment"]), id: z.uuid() })
    .nullable()
    .default(null),
});

const personSchema = z.object({
  given: z.string().default(""),
  family: z.string().default(""),
  /** An organisation, or a name that is not split; the two parts are then empty. */
  literal: z.string().default(""),
});
export type PersonName = z.output<typeof personSchema>;

const line = z.string().nullable().default(null);

/** A reference's details, one shape for what is looked up, added and corrected (`ReferenceFields`). */
const referenceFieldsSchema = z.object({
  title: z.string(),
  kind: z.string().default("misc"),
  authors: z.array(personSchema).default([]),
  editors: z.array(personSchema).default([]),
  /** `2024`, `2024-05` or `2024-05-17`: as far as the date is known. */
  published_on: line,
  venue: line,
  volume: line,
  issue: line,
  pages: line,
  publisher: line,
  place: line,
  edition: line,
  doi: line,
  url: line,
  accessed_on: line,
  abstract: line,
});
export type ReferenceFields = z.output<typeof referenceFieldsSchema>;

const referenceSchema = z.object({
  authors: z.array(z.string()).default([]),
  /** A whole year (`ReferenceImportRecord.year`), shown as written. */
  year: z
    .number()
    .int()
    .nullable()
    .default(null)
    .transform((year) => (year === null ? null : String(year))),
  venue: z.string().nullable().default(null),
  doi: z.string().nullable().default(null),
  url: z.string().nullable().default(null),
  item_type: z.string().nullable().default(null),
  /** The details to correct; null for a bookmark, and from an older backend. */
  fields: referenceFieldsSchema.nullable().default(null),
});

/** `LibraryItemResponse`. Unknown kinds and states are kept as strings and shown generically. */
export const itemSchema = z.object({
  id: z.uuid(),
  kind: z.string(),
  title: z.string(),
  tags: z.array(z.string()).default([]),
  note: z.string().nullable().default(null),
  /** `pending`, `processing`, `ready`, `failed`; null for anything but a file. */
  ingest_status: z.string().nullable().default(null),
  error_reason: z.string().nullable().default(null),
  bookmarked_document_id: z.uuid().nullable().default(null),
  created_at: z.string().nullable().default(null),
  mime: z.string().nullable().default(null),
  bytes: z.number().int().nonnegative().nullable().default(null),
  page_count: z.number().int().nonnegative().nullable().default(null),
  passage: passageSchema.nullable().default(null),
  reference: referenceSchema.nullable().default(null),
  has_references: z.boolean().default(false),
  /** It is, or was taken from, a paper known to have been retracted. False says nothing about it. */
  source_retracted: z.boolean().default(false),
  /** The catalogue courses the item is in (46-courses.md), however many. */
  course_ids: z.array(z.uuid()).default([]),
  /** A presigned read address (300 s), on a ready file's own read only. */
  url: z.string().nullable().default(null),
});
export type LibraryItem = z.output<typeof itemSchema>;

/** Whether an item's file is still being read by the backend. */
export function isReading(item: Pick<LibraryItem, "ingest_status">): boolean {
  return item.ingest_status === "pending" || item.ingest_status === "processing";
}

const itemsSchema = z.array(itemSchema);

/** The page size the list asks for. */
export const PAGE_SIZE = 50;

/** One page of the student's items, newest first, matching the search. */
export function listItems(
  client: ApiClient,
  query: ItemsQuery,
  cursor: string | null,
  options: { limit?: number; signal?: AbortSignal } = {},
): Promise<Page<LibraryItem[]>> {
  const params = new URLSearchParams({ limit: String(options.limit ?? PAGE_SIZE) });
  if (query.course !== null) params.set("course_id", query.course);
  if (query.kind === "recordings") params.set("recordings", "true");
  if (query.q !== "") params.set("query", query.q);
  for (const kind of query.kind === null ? [] : KINDS_OF[query.kind]) params.append("kind", kind);
  if (query.tag !== null) params.set("tag", query.tag);
  if (cursor !== null) params.set("cursor", cursor);
  return client.requestPage({
    method: "GET",
    path: `/v1/library/items?${params.toString()}`,
    schema: itemsSchema,
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
}

const path = (id: string) => `/v1/library/items/${encodeURIComponent(id)}`;

export function fetchItem(client: ApiClient, id: string, signal?: AbortSignal) {
  return client.request({
    method: "GET",
    path: path(id),
    schema: itemSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

export interface ItemChange {
  title?: string;
  tags?: string[];
  /** `null` clears the note. */
  note?: string | null;
}

export function updateItem(client: ApiClient, id: string, change: ItemChange) {
  return client.request({ method: "PATCH", path: path(id), body: change, schema: itemSchema });
}

/** Puts the item in one more course, or takes it out of one; its other courses stay as they are. */
export function fileItem(client: ApiClient, id: string, course: string, present: boolean) {
  return client.request({
    method: present ? "PUT" : "DELETE",
    path: `${path(id)}/courses/${encodeURIComponent(course)}`,
    schema: itemSchema,
  });
}

/** Removes an item softly: `restoreItem` brings it back (the Undo). */
export function removeItem(client: ApiClient, id: string) {
  return client.request({ method: "DELETE", path: path(id), schema: z.undefined() });
}

export function restoreItem(client: ApiClient, id: string) {
  return client.request({ method: "POST", path: `${path(id)}/restore`, schema: itemSchema });
}

const removedSchema = z.array(
  z.object({ id: z.uuid(), kind: z.string(), title: z.string(), deleted_at: z.string() }),
);

/** The items removed and still kept, the last removed first. */
export function listRemovedItems(client: ApiClient, signal?: AbortSignal) {
  return client.request({
    method: "GET",
    path: "/v1/library/removed",
    schema: removedSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

const transcriptSchema = z.object({
  passages: z.array(z.object({ starts_at_seconds: z.number().nonnegative(), text: z.string() })),
});
export type SpokenPassage = z.output<typeof transcriptSchema>["passages"][number];

/** What is said in a recording, in order, each passage with where it begins. */
export async function fetchTranscript(
  client: ApiClient,
  id: string,
  signal?: AbortSignal,
): Promise<SpokenPassage[]> {
  const { passages } = await client.request({
    method: "GET",
    path: `${path(id)}/transcript`,
    schema: transcriptSchema,
    ...(signal === undefined ? {} : { signal }),
  });
  return passages;
}

const openedUploadSchema = itemSchema.extend({
  /** The file was in the Library already, live: nothing new was made. */
  existing: z.boolean().default(false),
  upload: z
    .object({ url: z.string(), method: z.string(), content_type: z.string() })
    .nullable()
    .default(null),
});

/**
 * Opens a file's place in the Library. The same file (by its SHA-256) returns the item already there,
 * with `upload` only if its bytes are missing from storage.
 */
export function openUpload(
  client: ApiClient,
  file: {
    filename: string;
    mime: string;
    bytes: number;
    sha256: string;
    /** The course page the file is uploaded from. */
    course_id?: string;
  },
  idempotencyKey: string,
  signal?: AbortSignal,
) {
  return client.request({
    method: "POST",
    path: "/v1/library/items/upload",
    body: file,
    schema: openedUploadSchema,
    idempotencyKey,
    ...(signal === undefined ? {} : { signal }),
  });
}

/** Saves a cited passage. Saving one already saved returns the same item. */
export function pinPassage(client: ApiClient, citationId: string) {
  return client.request({
    method: "POST",
    path: "/v1/library/items/pin",
    body: { message_citation_id: citationId },
    schema: itemSchema,
  });
}

/** The student's own file a passage is saved from (eulen-backend `POST /v1/library/items/passage`). */
export interface PassageSource {
  kind: "library_item" | "attachment";
  id: string;
}

const savedSchema = itemSchema.extend({ existing: z.boolean().default(false) });

/**
 * Saves a passage the student selected in their own file (35-reader.md §5.4, F2). The backend keeps it
 * only if it finds the words in the file (`passage_not_in_file` otherwise), and answers with the item
 * already there when the same passage was saved before (`existing`).
 */
export function savePassage(
  client: ApiClient,
  file: PassageSource,
  passage: { page: number; text: string },
) {
  return client.request({
    method: "POST",
    path: "/v1/library/items/passage",
    body: { file, page: passage.page, text: passage.text },
    schema: savedSchema,
  });
}

const lookupSchema = z.object({
  reference: referenceFieldsSchema.nullable(),
  /** `not_recognised`, `not_found` or `unavailable`, where nothing was found. */
  failure: z.string().nullable(),
});

/** What a DOI or a web address is, to check. Saves nothing. */
export function lookUpReference(client: ApiClient, identifier: string) {
  return client.request({
    method: "POST",
    path: "/v1/references/lookup",
    body: { identifier },
    schema: lookupSchema,
  });
}

/** Adds a reference. One already in the Library is answered with that item (`existing`). */
export function addReference(client: ApiClient, fields: ReferenceFields) {
  return client.request({
    method: "POST",
    path: "/v1/library/items/reference",
    body: fields,
    schema: savedSchema,
  });
}

/** Replaces a reference's details; one left empty is cleared. */
export function editReference(client: ApiClient, id: string, fields: ReferenceFields) {
  return client.request({
    method: "PUT",
    path: `${path(id)}/reference`,
    body: fields,
    schema: itemSchema,
  });
}

/** The styles a reference can be cited in, by the names a style has everywhere (never translated). */
export const CITATION_STYLES = [
  { id: "apa", name: "APA" },
  { id: "mla", name: "MLA" },
  { id: "chicago", name: "Chicago" },
  { id: "turabian", name: "Turabian" },
  { id: "ieee", name: "IEEE" },
  { id: "harvard", name: "Harvard" },
] as const;
export type CitationStyle = (typeof CITATION_STYLES)[number]["id"];

const spansSchema = z.array(z.object({ text: z.string(), italic: z.boolean() }));
export type CitationSpans = z.output<typeof spansSchema>;

const citationsSchema = z.object({
  citations: z.array(
    z.object({
      item_id: z.uuid(),
      entry: spansSchema,
      in_text: spansSchema,
      /** Its number, in a style that numbers its list. */
      number: z.number().int().nullable().default(null),
    }),
  ),
});
export type WrittenCitation = z.output<typeof citationsSchema>["citations"][number];

/**
 * References written in a style, in the order the style lists them: each one's entry, and as cited in
 * the text. `ids` in the order they are first cited; one no longer in the Library is left out.
 */
export async function citeReferences(
  client: ApiClient,
  ids: readonly string[],
  style: CitationStyle,
  language: string,
  signal?: AbortSignal,
): Promise<WrittenCitation[]> {
  const { citations } = await client.request({
    method: "POST",
    path: "/v1/references/citations",
    body: { item_ids: ids, style, language },
    schema: citationsSchema,
    // Written by rule and stored nowhere: asking again is harmless, so it may be retried.
    idempotencyKey: crypto.randomUUID(),
    ...(signal === undefined ? {} : { signal }),
  });
  return citations;
}

/** One reference written in a style. */
export async function citeReference(
  client: ApiClient,
  id: string,
  style: CitationStyle,
  language: string,
  signal?: AbortSignal,
) {
  const citations = await citeReferences(client, [id], style, language, signal);
  return citations.find((citation) => citation.item_id === id) ?? null;
}

const tagsSchema = z.object({
  tags: z.array(z.object({ name: z.string(), count: z.number().int().nonnegative() })),
});
export type TagCount = z.output<typeof tagsSchema>["tags"][number];

export function fetchTags(client: ApiClient, signal?: AbortSignal) {
  return client.request({
    method: "GET",
    path: "/v1/library/tags",
    schema: tagsSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

const capabilitiesSchema = z.object({
  max_tags: z.number().int().positive(),
  max_tag_length: z.number().int().positive(),
  max_note_length: z.number().int().positive(),
  max_title_length: z.number().int().positive(),
  max_query_length: z.number().int().positive(),
  /** The longest passage saved from the reader, in characters (F2); absent from an older backend. */
  max_passage_length: z.number().int().positive().optional(),
  endnote: z.object({ max_bytes: z.number().int().positive(), extensions: z.array(z.string()) }),
  storage: z.object({
    allowance_bytes: z.number().int().nonnegative(),
    used_bytes: z.number().int().nonnegative(),
  }),
});
export type LibraryCapabilities = z.output<typeof capabilitiesSchema>;

export function fetchLibraryCapabilities(client: ApiClient, signal?: AbortSignal) {
  return client.request({
    method: "GET",
    path: "/v1/capabilities/library",
    schema: capabilitiesSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

const referencesSchema = z.object({
  references: z.array(
    z.object({
      title: z.string().nullable().default(null),
      authors: z.array(z.string()).default([]),
      year: z.string().nullable().default(null),
      journal: z.string().nullable().default(null),
      doi: z.string().nullable().default(null),
      raw: z.string().nullable().default(null),
    }),
  ),
});
export type PaperReference = z.output<typeof referencesSchema>["references"][number];

/** A paper's own reference list, as the backend read it from the file. */
export function fetchReferences(client: ApiClient, id: string, signal?: AbortSignal) {
  return client.request({
    method: "GET",
    path: `${path(id)}/references?format=json`,
    schema: referencesSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

export type ReferenceFormat = "bibtex" | "ris";

/** The same list as a file, to save. */
export function fetchReferencesFile(client: ApiClient, id: string, format: ReferenceFormat) {
  return client.requestBytes({
    path: `${path(id)}/references?format=${format}`,
    accept: format === "bibtex" ? "application/x-bibtex" : "application/x-research-info-systems",
  });
}

// ---------- Reference managers ----------

export const VENDORS = ["zotero", "mendeley", "endnote"] as const;
export type Vendor = (typeof VENDORS)[number];
export type ConnectedVendor = Exclude<Vendor, "endnote">;

const fileImportSchema = z.object({
  id: z.uuid(),
  filename: z.string(),
  /** `pending`, `imported`, `failed`. */
  status: z.string(),
  reason: z.string().nullable().default(null),
  imported: z.number().int().nonnegative().nullable().default(null),
  skipped: z.number().int().nonnegative().nullable().default(null),
  created_at: z.string(),
  finished_at: z.string().nullable().default(null),
});
export type FileImport = z.output<typeof fileImportSchema>;

const vendorSchema = z.object({
  vendor: z.string(),
  available: z.boolean(),
  connection: z
    .object({
      /** `connected` or `reauthorization_required`. */
      status: z.string(),
      connected_at: z.string(),
      last_sync_at: z.string().nullable().default(null),
      last_sync_outcome: z.string().nullable().default(null),
      last_sync_imported: z.number().int().nonnegative().nullable().default(null),
      last_sync_skipped: z.number().int().nonnegative().nullable().default(null),
    })
    .nullable()
    .default(null),
  last_import: fileImportSchema.nullable().default(null),
});
export type VendorView = z.output<typeof vendorSchema>;

export function fetchManagers(client: ApiClient, signal?: AbortSignal) {
  return client.request({
    method: "GET",
    path: "/v1/reference-managers",
    schema: z.array(vendorSchema),
    ...(signal === undefined ? {} : { signal }),
  });
}

/** Asks for the provider's address; the tab then leaves for it, and comes back to `/library/import`. */
export function connectManager(client: ApiClient, vendor: ConnectedVendor) {
  return client.request({
    method: "POST",
    path: `/v1/reference-managers/${vendor}/connect`,
    // The tab is sent there: an https address only, never another scheme.
    schema: z.object({ authorize_url: z.url({ protocol: /^https$/ }) }),
  });
}

/**
 * Claims the grant the provider's return left (`?completion=`), for the account that started the
 * connection only: a handle used, expired, for another vendor or begun by another account is `not_found`.
 * Connecting it starts the first import.
 */
export function completeManager(client: ApiClient, vendor: ConnectedVendor, completion: string) {
  return client.request({
    method: "POST",
    path: `/v1/reference-managers/${vendor}/complete`,
    body: { completion },
    schema: z.object({ status: z.string() }),
  });
}

export function syncManager(client: ApiClient, vendor: ConnectedVendor) {
  return client.request({
    method: "POST",
    path: `/v1/reference-managers/${vendor}/sync`,
    schema: z.object({ status: z.string() }),
  });
}

export function disconnectManager(client: ApiClient, vendor: ConnectedVendor) {
  return client.request({
    method: "DELETE",
    path: `/v1/reference-managers/${vendor}`,
    schema: z.object({ status: z.string(), revoked: z.boolean().default(false) }),
  });
}

/** Opens a file import: the bytes go to `url` next, with exactly `content_type`. */
export function openFileImport(
  client: ApiClient,
  file: { filename: string; bytes: number; sha256: string },
  signal?: AbortSignal,
) {
  return client.request({
    method: "POST",
    path: "/v1/reference-managers/endnote/import",
    body: file,
    schema: z.object({
      import_id: z.uuid(),
      url: z.string(),
      method: z.string(),
      content_type: z.string(),
    }),
    ...(signal === undefined ? {} : { signal }),
  });
}

export function fetchFileImport(client: ApiClient, id: string, signal?: AbortSignal) {
  return client.request({
    method: "GET",
    path: `/v1/reference-managers/endnote/imports/${encodeURIComponent(id)}`,
    schema: fileImportSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}
