/**
 * What every kind of document the Writer edits supplies to the screens it shares
 * (31-writer-architecture.md §17): a `doc` (`content.ts`), a `sheet` (`sheet.ts`) and `slides`
 * (`slides.ts`). Saving, suggestions, history, export and delete are the same for all three; only the
 * content's shape, what the backend would refuse in it, and how two versions compare differ by kind.
 *
 * A kind's content is compared as a list of **units**, the backend's own unit of a suggestion's review
 * (eulen-backend `writer_content._units`): a document's block, a deck's slide, a spreadsheet's cell
 * (with each tab's name before its cells). Two versions are compared unit by unit, and a partial
 * acceptance is composed of units the student kept and units they accepted, so it holds nothing but
 * the document's saved units and Eulen's.
 */

import type { Stretch } from "./diff";

export type EditorKind = "doc" | "sheet" | "slides";

/**
 * What the backend would refuse a content for, found before it is sent so it is said in words the
 * student can act on (A §7.5, §17.2). `position` is 1-based: a block, a slide or a tab; `where` names a
 * cell (`B4`) on a tab when the problem is in one.
 */
export type ContentProblem =
  | { kind: "headingTooLong"; position: number }
  | { kind: "paragraphTooComplex"; position: number }
  | { kind: "tooManyBlocks"; count: number }
  | { kind: "tableTooLarge"; position: number }
  | { kind: "codeTooLong"; position: number }
  | { kind: "tooManySlides"; count: number }
  | { kind: "slideTitleTooLong"; position: number }
  | { kind: "tooManyBullets"; position: number }
  | { kind: "notesTooLong"; position: number }
  | { kind: "tooManyTabs"; count: number }
  | { kind: "tabNameInvalid"; position: number; name: string }
  | { kind: "tabNameTaken"; position: number; name: string }
  | { kind: "tooManyCells"; position: number; name: string }
  | { kind: "cellTooLong"; name: string; where: string }
  | { kind: "formulaTooLong"; name: string; where: string }
  | { kind: "cellUnsaveable"; name: string; where: string }
  | { kind: "sheetTooWide"; name: string };

export interface Kind<C, U> {
  kind: EditorKind;
  /** The content as this kind reads it, or null where it is not one this app can read. */
  parse: (raw: unknown) => C | null;
  /** What the backend would refuse it for, or null. */
  problem: (content: C) => ContentProblem | null;
  /** Whether two contents are the same document, by value. */
  same: (a: C, b: C) => boolean;
  /** The content as units, in reading order. */
  units: (content: C) => U[];
  /** A unit's value as a string: equal strings are equal units, whatever order the JSON's keys came in. */
  key: (unit: U) => string;
  /** Content made of these units, in this order, with what `of` holds beside its own units. */
  fromUnits: (units: readonly U[], of?: C) => C;
  /**
   * The comparison's changes regrouped for reading, where a kind's unit is smaller than what a student
   * reads as one change (a spreadsheet's cell, within a run of rows). Optional: by default each run of
   * changed units between unchanged ones is a change.
   */
  regroup?: (stretches: Stretch<U>[]) => Stretch<U>[];
}

/**
 * A value as stable JSON: object keys sorted, so the same value gives the same string whatever order
 * its keys arrived in. `drop` names values left out as if unset (a run's `bold: false` is no bold).
 */
export function stableJson(value: unknown, drop: (entry: unknown) => boolean): string {
  return JSON.stringify(canonical(value, drop));
}

function canonical(value: unknown, drop: (entry: unknown) => boolean): unknown {
  if (Array.isArray(value)) return value.map((entry) => canonical(entry, drop));
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value)
      .filter(([, entry]) => !drop(entry))
      .toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, entry]) => [key, canonical(entry, drop)] as const);
    return Object.fromEntries(entries);
  }
  return value;
}

/** Leaves out what the backend treats as unset: `null`, a missing value, and `false` for a flag. */
export const unsetOrFalse = (entry: unknown) =>
  entry === null || entry === undefined || entry === false;

/** Leaves out only what is unset: for content where `false` is a value (a spreadsheet's cell). */
export const unset = (entry: unknown) => entry === null || entry === undefined;
