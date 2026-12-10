import { z } from "../../lib/api/zod";
import type { Stretch } from "./diff";
import { type ContentProblem, type Kind, stableJson, unset } from "./kinds";

/**
 * A spreadsheet's content, as `eulen-backend` stores and validates it (`writer_content.SheetContent`;
 * 31-writer-architecture.md §17.2): named tabs, each a sparse map of `A1` addresses to cells. A cell
 * holds a value (text, a number, a boolean) or a formula, stored as written without its `=` and never
 * computed here (A W19). Pure functions: the grid (`SheetEditor.tsx`) edits through them.
 */

/** `SheetCell`. Only what the content sets is present: a value, a formula, or both. */
export const sheetCellSchema = z.object({
  value: z.union([z.string(), z.number(), z.boolean()]).nullable().optional(),
  formula: z.string().nullable().optional(),
});
export type SheetCell = z.output<typeof sheetCellSchema>;

const tabSchema = z.object({
  name: z.string(),
  cells: z.record(z.string(), sheetCellSchema).default({}),
});
export type SheetTab = z.output<typeof tabSchema>;

/** `SheetContent`. */
export const sheetContentSchema = z.object({ sheets: z.array(tabSchema).min(1) });
export type SheetContent = { sheets: SheetTab[] };

/** The backend's bounds (`writer_content.py`), which a save is held to before it is sent. */
export const SHEET_LIMITS = {
  tabs: 50,
  tabName: 31,
  cellsPerTab: 50_000,
  cellText: 32_767,
  formula: 1_000,
  /** Rows holding a cell times the widest column: what a tab's CSV lays out. */
  layout: 1_000_000,
  columns: 16_384,
  rows: 1_048_576,
  /** The most cells one suggestion may be asked to rewrite (`REGION_LIMIT`). */
  askCells: 400,
} as const;

// ------------------------------------------------------------------------ Addresses ---

/** `1` is `A`, `26` is `Z`, `27` is `AA`. */
export function columnLetters(column: number): string {
  let letters = "";
  let rest = column;
  while (rest > 0) {
    const digit = (rest - 1) % 26;
    letters = String.fromCharCode(65 + digit) + letters;
    rest = Math.floor((rest - 1) / 26);
  }
  return letters;
}

/** `A` is 1, `AA` 27: the base-26 number a column's letters spell. */
export function columnNumber(letters: string): number {
  let number = 0;
  for (const letter of letters) number = number * 26 + (letter.charCodeAt(0) - 64);
  return number;
}

/** A cell's place: its column and row, each from 1. */
export interface Point {
  column: number;
  row: number;
}

const A1 = /^([A-Z]{1,3})([1-9][0-9]{0,6})$/;

/** The place an `A1` address names, or null where it names no cell of the grid. */
export function pointOf(address: string): Point | null {
  const match = A1.exec(address);
  if (match === null) return null;
  const column = columnNumber(match[1] ?? "");
  const row = Number(match[2]);
  if (column > SHEET_LIMITS.columns || row > SHEET_LIMITS.rows) return null;
  return { column, row };
}

export function addressOf(point: Point): string {
  return `${columnLetters(point.column)}${point.row}`;
}

/** A rectangle of cells, by its two corners in any order. */
export interface Range {
  anchor: Point;
  focus: Point;
}

/** A range's corners as top-start and bottom-end. */
export function bounds(range: Range): { start: Point; end: Point } {
  return {
    start: {
      column: Math.min(range.anchor.column, range.focus.column),
      row: Math.min(range.anchor.row, range.focus.row),
    },
    end: {
      column: Math.max(range.anchor.column, range.focus.column),
      row: Math.max(range.anchor.row, range.focus.row),
    },
  };
}

/** A range in `A1` notation: one address for one cell, `B2:D9` for more. */
export function rangeAddress(range: Range): string {
  const { start, end } = bounds(range);
  const first = addressOf(start);
  const last = addressOf(end);
  return first === last ? first : `${first}:${last}`;
}

export function rangeSize(range: Range): number {
  const { start, end } = bounds(range);
  return (end.column - start.column + 1) * (end.row - start.row + 1);
}

export function inRange(range: Range, point: Point): boolean {
  const { start, end } = bounds(range);
  return (
    point.column >= start.column &&
    point.column <= end.column &&
    point.row >= start.row &&
    point.row <= end.row
  );
}

/** The used extent of a tab: the last row and column holding a cell (0 when empty). */
export function extent(tab: SheetTab): { rows: number; columns: number } {
  let rows = 0;
  let columns = 0;
  for (const address of Object.keys(tab.cells)) {
    const point = pointOf(address);
    if (point === null) continue;
    rows = Math.max(rows, point.row);
    columns = Math.max(columns, point.column);
  }
  return { rows, columns };
}

// ------------------------------------------------------------------------ Values ---

/** Arabic-Indic and Eastern Arabic-Indic digits, and Arabic's decimal and grouping marks, as Western. */
function westernDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, ".")
    .replace(/٬/g, ",");
}

const NUMBER = /^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)?(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

/**
 * What a student typed into a cell, understood (A §17.3, W20): `=…` is a formula; a number in either
 * digit system, with `.` or `٫` as the decimal mark and optional grouping, is a number; `TRUE` and
 * `FALSE` are booleans; a leading `'` keeps the rest as text; anything else is text. Null clears the
 * cell.
 */
export function understand(typed: string): SheetCell | null {
  if (typed === "") return null;
  if (typed.startsWith("'")) {
    const text = typed.slice(1);
    return text === "" ? null : { value: text };
  }
  if (typed.startsWith("=") && typed.trim().length > 1) return { formula: typed.slice(1) };
  const trimmed = typed.trim();
  const western = westernDigits(trimmed);
  if (/\d/.test(western) && NUMBER.test(western)) {
    const number = Number(western.replaceAll(",", ""));
    if (Number.isFinite(number)) return { value: number };
  }
  const upper = trimmed.toUpperCase();
  if (upper === "TRUE") return { value: true };
  if (upper === "FALSE") return { value: false };
  return { value: typed };
}

/** Whether a text, typed as it is, would be understood as something other than this text. */
function readsAsOther(text: string): boolean {
  const understood = understand(text);
  return understood === null || understood.value !== text || understood.formula != null;
}

/**
 * A cell as it is written in the formula bar and copied: what, typed again, gives the same cell. A
 * formula with its `=`; text that would read as a number, a boolean or a formula with a leading `'`.
 */
export function editingText(cell: SheetCell | undefined): string {
  if (cell === undefined) return "";
  if (cell.formula != null) return `=${cell.formula}`;
  const value = cell.value;
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (typeof value === "number") return String(value);
  return value !== "" && readsAsOther(value) ? `'${value}` : value;
}

/** What a cell shows in the grid: a formula as written (with `=`), a value as stored. */
export function shownText(cell: SheetCell | undefined): string {
  if (cell === undefined) return "";
  if (cell.formula != null) return `=${cell.formula}`;
  const value = cell.value;
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  return String(value);
}

/** How a cell aligns: numbers and booleans to the end, as every spreadsheet shows them; else the start. */
export function alignmentOf(cell: SheetCell | undefined): "start" | "end" {
  if (cell === undefined || cell.formula != null) return "start";
  return typeof cell.value === "number" || typeof cell.value === "boolean" ? "end" : "start";
}

// ------------------------------------------------------------------------ Clipboard ---

/**
 * Rows of cells' texts as tab-separated text, the form every spreadsheet copies and pastes. A field
 * holding a tab, a line break or a quote is quoted, its quotes doubled.
 */
export function toTsv(rows: readonly (readonly string[])[]): string {
  return rows.map((row) => row.map(tsvField).join("\t")).join("\n");
}

/** One field of tab-separated text: quoted, its quotes doubled, when it holds a tab, a break or a quote. */
function tsvField(text: string): string {
  return /[\t\n\r"]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Tab-separated text as rows of fields, quoted fields included; a final line break ends no row. */
export function fromTsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let index = 0;
  const source = text.replace(/\r\n?/g, "\n");
  while (index < source.length) {
    const character = source[index] ?? "";
    if (quoted) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 2;
          continue;
        }
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field === "") {
      quoted = true;
    } else if (character === "\t") {
      row.push(field);
      field = "";
    } else if (character === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
    index += 1;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** A range of a tab as tab-separated text: each cell as it is written (`editingText`). */
export function rangeTsv(tab: SheetTab, range: Range): string {
  const { start, end } = bounds(range);
  const rows: string[][] = [];
  for (let row = start.row; row <= end.row; row += 1) {
    const fields: string[] = [];
    for (let column = start.column; column <= end.column; column += 1) {
      fields.push(editingText(tab.cells[addressOf({ column, row })]));
    }
    rows.push(fields);
  }
  return toTsv(rows);
}

/**
 * Tab-separated text pasted from `origin`, each field understood as if typed (A §17.3): the cells it
 * writes or clears and the range it fills, or null when it would reach past the grid's last row or
 * column (or holds nothing).
 */
export function pasteAt(
  origin: Point,
  text: string,
): { changes: Map<string, SheetCell | null>; range: Range } | null {
  const rows = fromTsv(text);
  const width = rows.reduce((widest, row) => Math.max(widest, row.length), 0);
  if (rows.length === 0 || width === 0) return null;
  const last = { column: origin.column + width - 1, row: origin.row + rows.length - 1 };
  if (last.column > SHEET_LIMITS.columns || last.row > SHEET_LIMITS.rows) return null;
  const changes = new Map<string, SheetCell | null>();
  for (const [r, row] of rows.entries()) {
    for (const [c, field] of row.entries()) {
      changes.set(addressOf({ column: origin.column + c, row: origin.row + r }), understand(field));
    }
  }
  return { changes, range: { anchor: origin, focus: last } };
}

/** Clearing a range: every filled cell of the tab inside it, found from the cells, not the range. */
export function clearing(tab: SheetTab, range: Range): Map<string, null> {
  const changes = new Map<string, null>();
  for (const address of Object.keys(tab.cells)) {
    const point = pointOf(address);
    if (point !== null && inRange(range, point)) changes.set(address, null);
  }
  return changes;
}

// ------------------------------------------------------------------------ Edits ---

/** The content with some cells of one tab written (a cell) or cleared (null). */
export function writeCells(
  content: SheetContent,
  tabIndex: number,
  changes: ReadonlyMap<string, SheetCell | null>,
): SheetContent {
  const tab = content.sheets[tabIndex];
  if (tab === undefined || changes.size === 0) return content;
  const cells = { ...tab.cells };
  for (const [address, cell] of changes) {
    if (cell === null) delete cells[address];
    else cells[address] = cell;
  }
  return {
    sheets: content.sheets.map((each, index) => (index === tabIndex ? { ...each, cells } : each)),
  };
}

/**
 * Whether a text holds only characters XML 1.0 carries, as the backend requires of a tab name
 * (`xml_text.xml_safe`): no C0 control character but tab, line feed and carriage return, no lone
 * surrogate, and neither U+FFFE nor U+FFFF.
 */
function xmlCarries(text: string): boolean {
  // Read by code point: a surrogate pair is one character, and a lone surrogate comes alone.
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (code === 0x09 || code === 0x0a || code === 0x0d) continue;
    if (code < 0x20) return false;
    if (code >= 0xd800 && code <= 0xdfff) return false;
    if (code === 0xfffe || code === 0xffff) return false;
  }
  return true;
}

/**
 * A sheet's name as two names are compared: case folded, as the backend's `str.casefold` does, so
 * "Straße" and "STRASSE" are one name. Upper case first, then lower, is the fold `String` offers: it
 * expands "ß" to "ss" as `casefold` does, where lower case alone would not.
 */
export function foldName(name: string): string {
  return name.toUpperCase().toLowerCase();
}

/** Whether a tab name is one the backend accepts (`_check_tab_name`). */
export function tabNameProblem(name: string): "invalid" | null {
  if (name.trim() === "" || name !== name.trim()) return "invalid";
  if (Array.from(name).length > SHEET_LIMITS.tabName) return "invalid";
  if (/[[\]:*?/\\]/.test(name)) return "invalid";
  if (!xmlCarries(name)) return "invalid";
  if (name.startsWith("'") || name.endsWith("'") || foldName(name) === "history") return "invalid";
  return null;
}

/** The first "Sheet {n}" (in the interface's words) no tab is already called. */
export function freshTabName(content: SheetContent, nameFor: (n: number) => string): string {
  const taken = new Set(content.sheets.map((tab) => foldName(tab.name)));
  for (let n = content.sheets.length + 1; ; n += 1) {
    const name = nameFor(n);
    if (!taken.has(foldName(name))) return name;
  }
}

export function addTab(content: SheetContent, name: string): SheetContent {
  return { sheets: [...content.sheets, { name, cells: {} }] };
}

export function renameTab(content: SheetContent, tabIndex: number, name: string): SheetContent {
  return {
    sheets: content.sheets.map((tab, index) => (index === tabIndex ? { ...tab, name } : tab)),
  };
}

/** The content with a tab put in at `tabIndex` (at the end, past the last). */
export function insertTab(content: SheetContent, tabIndex: number, tab: SheetTab): SheetContent {
  const sheets = [...content.sheets];
  sheets.splice(Math.min(Math.max(tabIndex, 0), sheets.length), 0, tab);
  return { sheets };
}

/** The content without one tab; a spreadsheet keeps at least one. */
export function deleteTab(content: SheetContent, tabIndex: number): SheetContent {
  if (content.sheets.length <= 1) return content;
  return { sheets: content.sheets.filter((_, index) => index !== tabIndex) };
}

// ------------------------------------------------------------------------ The kind ---

/** A text's length as the backend counts it, in characters (code points), not UTF-16 units. */
function characters(text: string): number {
  // Counting code points walks the text; most texts are far inside the bound in UTF-16 units already.
  return text.length <= SHEET_LIMITS.formula ? text.length : Array.from(text).length;
}

/** What the backend would refuse, by tab and cell, before it is sent (A §17.2). */
export function sheetProblem(content: SheetContent): ContentProblem | null {
  if (content.sheets.length > SHEET_LIMITS.tabs) {
    return { kind: "tooManyTabs", count: content.sheets.length };
  }
  const seen = new Set<string>();
  for (const [index, tab] of content.sheets.entries()) {
    const position = index + 1;
    if (tabNameProblem(tab.name) !== null) {
      return { kind: "tabNameInvalid", position, name: tab.name };
    }
    const folded = foldName(tab.name);
    if (seen.has(folded)) return { kind: "tabNameTaken", position, name: tab.name };
    seen.add(folded);
    const addresses = Object.keys(tab.cells);
    if (addresses.length > SHEET_LIMITS.cellsPerTab) {
      return { kind: "tooManyCells", position, name: tab.name };
    }
    for (const address of addresses) {
      const cell = tab.cells[address];
      if (typeof cell?.value === "string" && characters(cell.value) > SHEET_LIMITS.cellText) {
        return { kind: "cellTooLong", name: tab.name, where: address };
      }
      if (cell?.formula != null && characters(cell.formula) > SHEET_LIMITS.formula) {
        return { kind: "formulaTooLong", name: tab.name, where: address };
      }
      // A character the file cannot carry (a control character, a lone surrogate): the backend refuses
      // the cell (`_check_cell`, `validate_formula`), so it is named here, by its address.
      if (
        (typeof cell?.value === "string" && !xmlCarries(cell.value)) ||
        (cell?.formula != null && !xmlCarries(cell.formula))
      ) {
        return { kind: "cellUnsaveable", name: tab.name, where: address };
      }
    }
    const rows = new Set(addresses.map((address) => pointOf(address)?.row ?? 0)).size;
    if (rows * extent(tab).columns > SHEET_LIMITS.layout) {
      return { kind: "sheetTooWide", name: tab.name };
    }
  }
  return null;
}

/**
 * A spreadsheet's unit, as the backend's review counts them (`writer_content._units`): each tab's name,
 * then its cells in reading order (row, then column).
 */
export type SheetUnit =
  { type: "tab"; name: string } | { type: "cell"; tab: string; address: string; cell: SheetCell };

/** Cells in reading order: by row, then by column. */
export function readingOrder(addresses: Iterable<string>): string[] {
  return [...addresses]
    .map((address) => ({ address, point: pointOf(address) }))
    .toSorted(
      (a, b) =>
        (a.point?.row ?? 0) - (b.point?.row ?? 0) ||
        (a.point?.column ?? 0) - (b.point?.column ?? 0),
    )
    .map((entry) => entry.address);
}

function sheetUnits(content: SheetContent): SheetUnit[] {
  return content.sheets.flatMap((tab): SheetUnit[] => [
    { type: "tab", name: tab.name },
    ...readingOrder(Object.keys(tab.cells)).map((address): SheetUnit => ({
      type: "cell",
      tab: tab.name,
      address,
      cell: tab.cells[address] ?? {},
    })),
  ]);
}

function sheetUnitKey(unit: SheetUnit): string {
  if (unit.type === "tab") return JSON.stringify(["tab", unit.name]);
  return JSON.stringify(["cell", unit.tab, unit.address, stableJson(unit.cell, unset)]);
}

/**
 * Content made of units: each tab where its name first comes, with the cells that name it. A tab named
 * twice is one tab, and a cell whose tab is not among the units is left out, so the result is always a
 * spreadsheet the backend can store.
 */
function sheetFromUnits(units: readonly SheetUnit[]): SheetContent {
  const tabs = new Map<string, SheetTab>();
  for (const unit of units) {
    if (unit.type === "tab" && !tabs.has(unit.name))
      tabs.set(unit.name, { name: unit.name, cells: {} });
  }
  for (const unit of units) {
    if (unit.type === "cell") {
      const tab = tabs.get(unit.tab);
      if (tab !== undefined) tab.cells[unit.address] = unit.cell;
    }
  }
  return { sheets: [...tabs.values()] };
}

/** The rows a run of units touches, or null where it holds no cell. */
function rowsOf(units: readonly SheetUnit[]): { first: number; last: number } | null {
  let first = Number.POSITIVE_INFINITY;
  let last = 0;
  for (const unit of units) {
    if (unit.type !== "cell") continue;
    const row = pointOf(unit.address)?.row ?? 0;
    first = Math.min(first, row);
    last = Math.max(last, row);
  }
  return last === 0 ? null : { first, last };
}

/**
 * A spreadsheet's changes as a student reads them (A W24): cells changed in the same or neighbouring
 * rows of one sheet are one change, with the unchanged cells between them carried inside it on both
 * sides. Editing a column of a table is then one change, not one a row, and a review stays readable
 * and inside the page's element budget. Taking either side of a merged change still yields only the
 * two versions' own units, since the cells carried between are the same on both.
 */
export function regroupSheet(stretches: Stretch<SheetUnit>[]): Stretch<SheetUnit>[] {
  const merged: Stretch<SheetUnit>[] = [];
  for (const stretch of stretches) {
    const previous = merged.at(-1);
    const between = merged.at(-2);
    if (
      stretch.kind === "change" &&
      previous?.kind === "same" &&
      between?.kind === "change" &&
      previous.units.every((unit) => unit.type === "cell")
    ) {
      const before = rowsOf([...between.hunk.removed, ...between.hunk.added]);
      const after = rowsOf([...stretch.hunk.removed, ...stretch.hunk.added]);
      const tabOf = (units: readonly SheetUnit[]) =>
        units.find((unit) => unit.type === "cell")?.tab ?? null;
      const sameTab =
        tabOf([...between.hunk.added, ...between.hunk.removed]) ===
        tabOf([...stretch.hunk.added, ...stretch.hunk.removed]);
      if (before !== null && after !== null && sameTab && after.first <= before.last + 1) {
        merged.splice(-2, 2, {
          kind: "change",
          index: between.index,
          hunk: {
            at: between.hunk.at,
            removed: [...between.hunk.removed, ...previous.units, ...stretch.hunk.removed],
            added: [...between.hunk.added, ...previous.units, ...stretch.hunk.added],
          },
        });
        continue;
      }
    }
    merged.push(stretch);
  }
  return renumbered(boundChanges(merged));
}

/**
 * The most changes one comparison of a spreadsheet shows. Past it, the remaining changes are one last
 * change, with the unchanged cells between them carried on both sides, so however scattered an edit is,
 * a review stays within the page's element budget (FRONTEND_TECH_STACK.md §8.1 C) and every change is
 * still the student's to accept or reject.
 */
export const MOST_SHEET_CHANGES = 12;

function boundChanges(stretches: Stretch<SheetUnit>[]): Stretch<SheetUnit>[] {
  let seen = 0;
  const cut = stretches.findIndex(
    (stretch) => stretch.kind === "change" && ++seen === MOST_SHEET_CHANGES,
  );
  const first = stretches[cut];
  if (cut < 0 || first?.kind !== "change") return stretches;
  const rest = stretches.slice(cut + 1);
  // Unchanged units after the last change stay outside it.
  const lastChange = rest.findLastIndex((stretch) => stretch.kind === "change");
  if (lastChange < 0) return stretches;
  const removed = [...first.hunk.removed];
  const added = [...first.hunk.added];
  for (const stretch of rest.slice(0, lastChange + 1)) {
    if (stretch.kind === "same") {
      removed.push(...stretch.units);
      added.push(...stretch.units);
    } else {
      removed.push(...stretch.hunk.removed);
      added.push(...stretch.hunk.added);
    }
  }
  return [
    ...stretches.slice(0, cut),
    { kind: "change", index: first.index, hunk: { at: first.hunk.at, removed, added } },
    ...rest.slice(lastChange + 1),
  ];
}

/** Changes numbered again in reading order, from 0. */
function renumbered(stretches: Stretch<SheetUnit>[]): Stretch<SheetUnit>[] {
  let index = 0;
  return stretches.map((stretch) =>
    stretch.kind === "change" ? { ...stretch, index: index++ } : stretch,
  );
}

export const SHEET_KIND: Kind<SheetContent, SheetUnit> = {
  kind: "sheet",
  parse: (raw) => {
    const parsed = sheetContentSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  },
  problem: sheetProblem,
  same: (a, b) => {
    const left = sheetUnits(a).map(sheetUnitKey);
    const right = sheetUnits(b).map(sheetUnitKey);
    return left.length === right.length && left.every((key, index) => key === right[index]);
  },
  units: sheetUnits,
  key: sheetUnitKey,
  fromUnits: sheetFromUnits,
  regroup: regroupSheet,
};

/** A new spreadsheet: one empty tab. */
export function emptySheet(firstTabName: string): SheetContent {
  return { sheets: [{ name: firstTabName, cells: {} }] };
}
