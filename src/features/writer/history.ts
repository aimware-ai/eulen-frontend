import type { Revision } from "./api";

/**
 * A document's history as the student reads it (32-writer.md §4.5): every save is a revision, so a
 * session of typing is dozens of them. They are told as one entry per sitting, as a word processor's
 * version history does: the student's own saves no more than `SITTING_GAP_MS` apart are one entry;
 * each change of Eulen's, each restore and the document's creation is its own.
 */
export const SITTING_GAP_MS = 30 * 60 * 1_000;

export type EntryKind = "mine" | "eulen" | "restore" | "created";

export interface HistoryEntry {
  kind: EntryKind;
  /** The entry's latest revision: what the document was at its end, and what restoring it brings back. */
  latest: Revision;
  /** Its earliest revision. */
  earliest: Revision;
  /** The revision just before the entry, to compare with; null for the first, or when not yet loaded. */
  before: Revision | null;
}

function kindOf(revision: Revision, isFirst: boolean): EntryKind {
  if (revision.origin === "assistant") return "eulen";
  if (revision.restored_from !== null) return "restore";
  if (isFirst) return "created";
  return "mine";
}

/**
 * Groups revisions, newest first as the backend lists them, into entries. `complete` says whether the
 * list reaches the document's first revision (no further page): only then is the last one "Created".
 */
export function entriesOf(revisions: readonly Revision[], complete: boolean): HistoryEntry[] {
  const entries: HistoryEntry[] = [];
  for (const [index, revision] of revisions.entries()) {
    const isFirst = complete && index === revisions.length - 1;
    const kind = kindOf(revision, isFirst);
    const open = entries.at(-1);
    if (
      open !== undefined &&
      kind === "mine" &&
      open.kind === "mine" &&
      Date.parse(open.earliest.created_at) - Date.parse(revision.created_at) <= SITTING_GAP_MS
    ) {
      open.earliest = revision;
      continue;
    }
    entries.push({ kind, latest: revision, earliest: revision, before: null });
  }
  // Each entry is compared with the revision just before its earliest one.
  for (const entry of entries) {
    const index = revisions.indexOf(entry.earliest);
    entry.before = revisions[index + 1] ?? null;
  }
  return entries;
}
