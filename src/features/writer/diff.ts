import { diffArrays, diffWords } from "diff";
import { type Block, blockText } from "./content";
import type { Kind } from "./kinds";

/**
 * What changed between two versions of a document, as tracked changes (31-writer-architecture.md §8):
 * blocks compared whole, so a change is a run of blocks removed and a run added in their place (a
 * "hunk"), the unit the student accepts or rejects; and, inside a block that was rewritten, the words
 * that changed, so a one-word edit to a long paragraph reads as one word.
 */

/** One change: `removed` units of the earlier version replaced by `added` units of the later one. */
export interface Hunk<U = Block> {
  /** Where the change starts in the earlier version's units. */
  at: number;
  removed: U[];
  added: U[];
}

/** A stretch of the comparison: units both versions share, or a change. */
export type Stretch<U = Block> =
  { kind: "same"; units: U[] } | { kind: "change"; hunk: Hunk<U>; index: number };

/**
 * The two versions compared unit by unit (a document's blocks, a deck's slides, a spreadsheet's cells),
 * in reading order, with each change numbered from 0. Units are equal when their `key`s are.
 */
export function compareUnits<U>(
  before: readonly U[],
  after: readonly U[],
  key: (unit: U) => string,
): Stretch<U>[] {
  const keyed = (units: readonly U[]) => units.map((unit) => ({ unit, key: key(unit) }));
  const parts = diffArrays(keyed(before), keyed(after), {
    comparator: (a, b) => a.key === b.key,
  });
  const stretches: Stretch<U>[] = [];
  let at = 0;
  let index = 0;
  let pending: Hunk<U> | null = null;
  const close = () => {
    if (pending === null) return;
    stretches.push({ kind: "change", hunk: pending, index });
    index += 1;
    pending = null;
  };
  for (const part of parts) {
    const units = part.value.map((entry) => entry.unit);
    if (!part.added && !part.removed) {
      close();
      stretches.push({ kind: "same", units });
      at += units.length;
      continue;
    }
    pending ??= { at, removed: [], added: [] };
    if (part.removed) {
      pending.removed.push(...units);
      at += units.length;
    } else {
      pending.added.push(...units);
    }
  }
  close();
  return stretches;
}

/** Two versions of a kind's content compared as the student reads them (`Kind.regroup`). */
export function compareContent<C, U>(kind: Kind<C, U>, before: C, after: C): Stretch<U>[] {
  const stretches = compareUnits(kind.units(before), kind.units(after), kind.key);
  return kind.regroup === undefined ? stretches : kind.regroup(stretches);
}

/** The changes alone. */
export function hunks<U>(stretches: readonly Stretch<U>[]): Hunk<U>[] {
  return stretches.flatMap((stretch) => (stretch.kind === "change" ? [stretch.hunk] : []));
}

/**
 * The units after the student's decisions: each change taken (its added units) or left (its removed
 * units), every shared unit as it was. With every change taken it is the later version; with none, the
 * earlier one.
 */
export function compose<U>(stretches: readonly Stretch<U>[], taken: ReadonlySet<number>): U[] {
  return stretches.flatMap((stretch) => {
    if (stretch.kind === "same") return stretch.units;
    return taken.has(stretch.index) ? stretch.hunk.added : stretch.hunk.removed;
  });
}

/** A piece of a rewritten block's words: kept, removed or added. */
export interface WordPiece {
  text: string;
  kind: "same" | "removed" | "added";
}

/**
 * How many word edits a comparison may find before it stops being readable or cheap: a change larger
 * than this is shown as the whole block removed and the whole new one added.
 */
const MAX_WORD_EDITS = 400;

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "word" })
    : undefined;

/**
 * The words that changed between two texts, or null when a word comparison would not help: no
 * segmenter, or so many changes that the text reads better replaced whole. Words are found by the
 * platform's word segmenter, which knows Arabic as well as English.
 */
export function textChanges(before: string, after: string): WordPiece[] | null {
  // Without the segmenter, words are found by a pattern that reads each Arabic letter as a word of its
  // own, which would mark changes inside words and break their joining: the text is shown whole.
  if (segmenter === undefined) return null;
  const parts = diffWords(before, after, {
    intlSegmenter: segmenter,
    maxEditLength: MAX_WORD_EDITS,
  });
  if (parts === undefined) return null;
  const pieces = parts.map((part): WordPiece => ({
    text: part.value,
    kind: part.added ? "added" : part.removed ? "removed" : "same",
  }));
  const kept = pieces.filter((piece) => piece.kind === "same" && piece.text.trim() !== "").length;
  return kept === 0 ? null : pieces;
}

/** The words that changed between two blocks of the same kind, or null (`textChanges`). */
export function wordChanges(before: Block, after: Block): WordPiece[] | null {
  if (before.type !== after.type) return null;
  return textChanges(blockText(before), blockText(after));
}
