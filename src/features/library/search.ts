import { lazySchema, z } from "../../lib/api/zod";
import { type ItemsQuery, KIND_FILTERS, type KindFilter } from "./kinds";

/** What the list's address holds (25-library-architecture.md §4): the search, the kind, the tag
 * and the course. */
export interface LibrarySearch {
  q?: string;
  kind?: KindFilter;
  tag?: string;
  course?: string;
}

const text = lazySchema(() => z.string().trim().min(1).max(200));
const course = lazySchema(() => z.uuid());
const kind = lazySchema(() => z.enum(KIND_FILTERS));

/** The list's search, checked key by key: a malformed value is dropped rather than failing the page. */
export function validateLibrarySearch(search: Record<string, unknown>): LibrarySearch {
  const q = text().safeParse(search["q"]);
  const k = kind().safeParse(search["kind"]);
  const filed = course().safeParse(search["course"]);
  const tag = text().safeParse(search["tag"]);
  return {
    ...(q.success ? { q: q.data } : {}),
    ...(k.success ? { kind: k.data } : {}),
    ...(tag.success ? { tag: tag.data } : {}),
    ...(filed.success ? { course: filed.data } : {}),
  };
}

export function itemsQueryOf(search: LibrarySearch): ItemsQuery {
  return {
    q: search.q ?? "",
    kind: search.kind ?? null,
    tag: search.tag ?? null,
    course: search.course ?? null,
  };
}

/** `/library/$itemId`: the moment of a recording to open at, in seconds. */
export interface ItemSearch {
  t?: number;
}

export function validateItemSearch(search: Record<string, unknown>): ItemSearch {
  const t = z.coerce
    .number()
    .finite()
    .nonnegative()
    .safeParse(search["t"] ?? undefined);
  return t.success ? { t: t.data } : {};
}

/** Where a reference manager's sign-in came back to (`/library/import`): read once, then removed. */
export interface ImportSearch {
  vendor?: "zotero" | "mendeley";
  /** `authorized`: the provider granted access; the page claims it with `completion` for this account. */
  result?: "authorized" | "failed";
  completion?: string;
  reason?: string;
}

export function validateImportSearch(search: Record<string, unknown>): ImportSearch {
  const vendor = z.enum(["zotero", "mendeley"]).safeParse(search["vendor"]);
  const result = z.enum(["authorized", "failed"]).safeParse(search["result"]);
  const completion = z.string().min(1).max(256).safeParse(search["completion"]);
  const reason = z.string().max(40).safeParse(search["reason"]);
  return {
    ...(vendor.success ? { vendor: vendor.data } : {}),
    ...(result.success ? { result: result.data } : {}),
    ...(completion.success ? { completion: completion.data } : {}),
    ...(reason.success ? { reason: reason.data } : {}),
  };
}
