import { diffArrays, diffWords } from "diff";
import { type Block, blockKey, blockText } from "./content";

/**
 * What changed between two versions of a document, as tracked changes (31-writer-architecture.md §8):
 * blocks compared whole, so a change is a run of blocks removed and a run added in their place (a
 * "hunk"), the unit the student accepts or rejects; and, inside a block that was rewritten, the words
 * that changed, so a one-word edit to a long paragraph reads as one word.
 */

/** One change: `removed` blocks of the earlier version replaced by `added` blocks of the later one. */
export interface Hunk {
  /** Where the change starts in the earlier version's blocks. */
  at: number;
  removed: Block[];
  added: Block[];
}

/** A stretch of the comparison: blocks both versions share, or a change. */
export type Stretch =
  { kind: "same"; blocks: Block[] } | { kind: "change"; hunk: Hunk; index: number };

/** The two versions compared block by block, in reading order, with each change numbered from 0. */
function keyed(blocks: readonly Block[]) {
  return blocks.map((block) => ({ block, key: blockKey(block) }));
}

export function compare(before: readonly Block[], after: readonly Block[]): Stretch[] {
  const parts = diffArrays(keyed(before), keyed(after), {
    comparator: (a, b) => a.key === b.key,
  });
  const stretches: Stretch[] = [];
  let at = 0;
  let index = 0;
  let pending: Hunk | null = null;
  const close = () => {
    if (pending === null) return;
    stretches.push({ kind: "change", hunk: pending, index });
    index += 1;
    pending = null;
  };
  for (const part of parts) {
    const blocks = part.value.map((entry) => entry.block);
    if (!part.added && !part.removed) {
      close();
      stretches.push({ kind: "same", blocks });
      at += blocks.length;
      continue;
    }
    pending ??= { at, removed: [], added: [] };
    if (part.removed) {
      pending.removed.push(...blocks);
      at += blocks.length;
    } else {
      pending.added.push(...blocks);
    }
  }
  close();
  return stretches;
}

/** The changes alone. */
export function hunks(stretches: readonly Stretch[]): Hunk[] {
  return stretches.flatMap((stretch) => (stretch.kind === "change" ? [stretch.hunk] : []));
}

/**
 * The document after the student's decisions: each change taken (its added blocks) or left (its removed
 * blocks), every shared block as it was. With every change taken it is the later version; with none,
 * the earlier one.
 */
export function compose(stretches: readonly Stretch[], taken: ReadonlySet<number>): Block[] {
  return stretches.flatMap((stretch) => {
    if (stretch.kind === "same") return stretch.blocks;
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
 * The words that changed between two blocks of the same kind, or null when a word comparison would not
 * help: different kinds of block, or so many changes that the block reads better replaced whole. Words
 * are found by the platform's word segmenter, which knows Arabic as well as English.
 */
export function wordChanges(before: Block, after: Block): WordPiece[] | null {
  // Without the segmenter, words are found by a pattern that reads each Arabic letter as a word of its
  // own, which would mark changes inside words and break their joining: the block is shown whole.
  if (before.type !== after.type || segmenter === undefined) return null;
  const parts = diffWords(blockText(before), blockText(after), {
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
