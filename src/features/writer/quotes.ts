import type { Descendant, Path, Point as TextPoint, TRange } from "platejs";
import type { PlateEditor } from "platejs/react";
import type { FormulaElement, MathElement, ReferenceElement } from "./content";
import { elementAs } from "./objects";
import { type Point, pointOf, type SheetContent, shownText } from "./sheet";
import type { SlidesContent } from "./slides";

/**
 * Finding the words feedback quotes where they stand now (32-writer.md §4.8). A quotation is the
 * document's own words as its plain text held them, line breaks and list marks included, so the two are
 * compared by their letters and digits alone.
 */

const SPOKEN = /[\p{L}\p{N}]/u;

const bare = (text: string) =>
  text
    .split("")
    .filter((character) => SPOKEN.test(character))
    .join("");

/** The quotation whole, then its longest line: one that spans blocks may hold marks they do not. */
function attempts(quote: string): string[] {
  const lines = quote
    .split("\n")
    .map(bare)
    .toSorted((a, b) => b.length - a.length);
  return [bare(quote), ...lines.slice(0, 1)].filter((each) => each !== "");
}

/** Where the quoted words are in a document's text, or null where they no longer are. */
export function findInText(editor: PlateEditor, quote: string): TRange | null {
  const places: { start: TextPoint; end: TextPoint }[] = [];
  let text = "";
  const add = (words: string, path: Path, whole: boolean) => {
    for (const [offset, character] of words.split("").entries()) {
      if (!SPOKEN.test(character)) continue;
      text += character;
      places.push(
        whole
          ? { start: { path, offset: 0 }, end: { path, offset: 0 } }
          : { start: { path, offset }, end: { path, offset: offset + 1 } },
      );
    }
  };
  const visit = (node: Descendant, path: Path) => {
    if (typeof node["text"] === "string") {
      add(node["text"], path, false);
      return;
    }
    // What is drawn from its own words (a formula, a citation) is found as a whole.
    if (node["type"] === "math") add(elementAs<MathElement>(node).tex, [...path, 0], true);
    else if (node["type"] === "formula") {
      add(elementAs<FormulaElement>(node).run.text, [...path, 0], true);
    } else if (node["type"] === "reference") {
      for (const run of elementAs<ReferenceElement>(node).runs) add(run.text, [...path, 0], true);
    } else if (Array.isArray(node["children"])) {
      for (const [index, child] of node.children.entries()) visit(child, [...path, index]);
    }
  };
  for (const [index, node] of editor.children.entries()) visit(node, [index]);
  for (const wanted of attempts(quote)) {
    const at = text.indexOf(wanted);
    const first = places[at];
    const last = places[at + wanted.length - 1];
    if (at >= 0 && first !== undefined && last !== undefined) {
      return { anchor: first.start, focus: last.end };
    }
  }
  return null;
}

/**
 * Selects `range` and brings its words to the middle of what scrolls them (the page, or the page and the
 * panel above it as one). The editor brings a selection into view only when it is the one to draw it in
 * the page, which it is not once focus has restored it. Instant, as the outline's jump is.
 */
export function showInText(editor: PlateEditor, range: TRange): void {
  editor.tf.select(range);
  editor.tf.focus();
  const drawn = editor.api.toDOMRange(range);
  if (drawn === undefined) return;
  // Everything that scrolls them, from the inside out: a wide table inside the page, then the page.
  for (
    let element = drawn.startContainer.parentElement;
    element !== null;
    element = element.parentElement
  ) {
    const { overflowX, overflowY, direction } = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    if (SCROLLS.has(overflowY) && element.scrollHeight > element.clientHeight) {
      const words = drawn.getBoundingClientRect();
      // Words taller than the view start at its top.
      const above = Math.max(0, (element.clientHeight - words.height) / 2);
      element.scrollBy({ top: words.top - box.top - above });
    }
    if (SCROLLS.has(overflowX) && element.scrollWidth > element.clientWidth) {
      const words = drawn.getBoundingClientRect();
      const left = words.left - box.left;
      const right = words.right - box.right;
      // Sideways only where they are out of sight; words wider than the view start at its start.
      if (left < 0 || right > 0) {
        const wide = words.width > element.clientWidth;
        const start = direction === "rtl" ? right : left;
        element.scrollBy({ left: wide ? start : (left + right) / 2 });
      }
    }
  }
}

const SCROLLS = new Set(["auto", "scroll"]);

/** The marks a deck's and a spreadsheet's plain text carries, which are not the student's words. */
const SLIDE_MARK = /^\[slide \d+\] |^- |^\[notes\] /gmu;
const CELL_LINE = /^([A-Z]{1,3}\d+)\t(.*)$/u;

/** A quotation as it is shown: without the marks of the text it was found in. */
export function quoteWords(kind: string, quote: string): string {
  if (kind === "slides") return quote.replace(SLIDE_MARK, "").trim();
  if (kind === "sheet") {
    return quote
      .split("\n")
      .map((line) => line.replace(CELL_LINE, "$1: $2"))
      .join("\n")
      .trim();
  }
  return quote.trim();
}

/** Which of a slide's fields: its title, a point by its place, or its speaker notes. */
export type SlideField = "title" | "notes" | number;

/** Quoted words in a deck: their slide, the field they begin in, and where they stand in its text. */
export interface SlideWords {
  slide: number;
  field: SlideField;
  start: number;
  end: number;
}

/** Where a deck holds the quoted words; null where no slide holds them. */
export function findInSlides(content: SlidesContent, quote: string): SlideWords | null {
  for (const wanted of attempts(quoteWords("slides", quote))) {
    for (const [slide, { title, bullets, notes }] of content.slides.entries()) {
      const fields: [SlideField, string][] = [
        ["title", title],
        ...bullets.map((bullet, at): [SlideField, string] => [at, bullet]),
        ["notes", notes ?? ""],
      ];
      // Each letter and digit of the slide, and where it stands.
      const letters = fields.flatMap(([field, text]) =>
        text
          .split("")
          .flatMap((letter, at) => (SPOKEN.test(letter) ? [{ letter, field, at }] : [])),
      );
      const at = letters
        .map(({ letter }) => letter)
        .join("")
        .indexOf(wanted);
      const first = letters[at];
      if (first === undefined) continue;
      const last = letters
        .slice(at, at + wanted.length)
        .findLast(({ field }) => field === first.field);
      return { slide, field: first.field, start: first.at, end: (last ?? first).at + 1 };
    }
  }
  return null;
}

/** The cell a quotation names, or the first whose text holds it; null where there is none now. */
export function findInSheet(
  content: SheetContent,
  quote: string,
): { tab: number; point: Point } | null {
  const lines = quote.split("\n");
  const line = lines.find((each) => CELL_LINE.test(each));
  const [, address, value] = line === undefined ? [] : (CELL_LINE.exec(line) ?? []);
  const wanted = bare(value ?? quote);
  if (wanted === "") return null;
  for (const [tab, sheet] of content.sheets.entries()) {
    for (const [reference, cell] of Object.entries(sheet.cells)) {
      if (address !== undefined && reference !== address) continue;
      const held = bare(`${shownText(cell)}${cell.formula ?? ""}`);
      const point = pointOf(reference);
      if (point !== null && held !== "" && (held.includes(wanted) || wanted.includes(held))) {
        return { tab, point };
      }
    }
  }
  return null;
}
