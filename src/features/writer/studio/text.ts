import type { EditorBlock, EditorValue, Inline } from "../content";

/**
 * What the workspace reads from the text as it is written (37-writer-document-workspace.md §5): the
 * headings, for the outline, and the number of words. Both are read from the editor's own tree, so they
 * are true of what is on the page now, saved or not.
 */

function inlineText(children: readonly Inline[]): string {
  return children
    .map((child) => {
      if ("text" in child) return child.text;
      if ("runs" in child) return child.runs.map((run) => run.text).join("");
      // A formula is not words.
      return "run" in child ? " " : inlineText(child.children);
    })
    .join("");
}

/**
 * A block's words: a list's are its items' and a table's its cells', a line each. A diagram, a formula,
 * code, the bibliography and an unknown block have none, as an essay's length is counted.
 */
export function blockWords(block: EditorBlock): string {
  if (block.type === "ul" || block.type === "ol") {
    return block.children.map((item) => inlineText(item.children)).join("\n");
  }
  if (block.type === "table") {
    return block.children
      .flatMap((row) => row.children.map((cell) => inlineText(cell.children)))
      .join("\n");
  }
  if (block.type === "p" || block.type === "li") return inlineText(block.children);
  if (block.type === "h1" || block.type === "h2" || block.type === "h3") {
    return inlineText(block.children);
  }
  return "";
}

export interface OutlineEntry {
  /** The heading's place among the editor's blocks. */
  index: number;
  level: 1 | 2 | 3;
  text: string;
}

const LEVELS = { h1: 1, h2: 2, h3: 3 } as const;

/** The document's headings, in order. A heading with no text yet is kept: it is still a place to go. */
export function outlineOf(value: EditorValue): OutlineEntry[] {
  const entries: OutlineEntry[] = [];
  value.forEach((block, index) => {
    if (block.type === "h1" || block.type === "h2" || block.type === "h3") {
      entries.push({ index, level: LEVELS[block.type], text: inlineText(block.children).trim() });
    }
  });
  return entries;
}

/** The heading whose section holds the block at `index`: the last heading at or before it. */
export function sectionOf(entries: readonly OutlineEntry[], index: number | null): number | null {
  if (index === null) return null;
  let found: number | null = null;
  for (const entry of entries) {
    if (entry.index > index) break;
    found = entry.index;
  }
  return found;
}

/**
 * How many words a text holds. `Intl.Segmenter` finds them as each script writes them, so Arabic,
 * English and a sentence mixing both are counted alike; where it is absent, runs between spaces are
 * counted, which is right for both languages Eulen is written in.
 */
export function countWords(text: string, locale: string): number {
  if (typeof Intl.Segmenter === "function") {
    let count = 0;
    for (const part of new Intl.Segmenter(locale, { granularity: "word" }).segment(text)) {
      if (part.isWordLike === true) count += 1;
    }
    return count;
  }
  return text.split(/\s+/u).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

export function wordsIn(value: EditorValue, locale: string): number {
  return countWords(value.map(blockWords).join("\n"), locale);
}
