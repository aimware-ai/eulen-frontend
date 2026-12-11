import type { SheetCell, SheetContent } from "../sheet";
import { foldName, pointOf, SHEET_LIMITS } from "../sheet";
import { EXCEL_FUNCTIONS } from "./excel-names";
import {
  type Args,
  DATE_FUNCTIONS,
  type Fn,
  FUNCTIONS,
  power,
  serialOf,
  VOLATILE,
} from "./functions";
import { type Node, parseFormula } from "./parse";
import {
  compare,
  EMPTY,
  error,
  type ErrorCode,
  isEmpty,
  isError,
  isUnsupported,
  numberResult,
  type RangeValue,
  type Scalar,
  textResult,
  toNumber,
  toText,
  UNSUPPORTED,
  type UnsupportedValue,
  type Value,
} from "./values";

/**
 * A spreadsheet's formulas calculated (31-writer-architecture.md §17.11): read once each, evaluated
 * in the order they depend on one another, and on an edit only what the edit reaches is calculated again.
 *
 * - **Order without recursion.** A cell's precedents are calculated first by an explicit stack, so a
 *   chain of 50,000 cells is as safe as a chain of two; only a single formula's own tree is walked
 *   recursively, and its depth is bounded where it is read (`parse.ts`, `MAX_DEPTH`).
 * - **Cycles.** A cell met again while its own precedents are being calculated closes a cycle: every
 *   cell in the cycle is `#CIRC!` (W29), and a cell that depends on one shows it.
 * - **Incremental.** An update compares each cell with the one it replaces; a changed cell, every
 *   formula that refers to it (directly or through a range), and theirs in turn are calculated again,
 *   with the formulas that read today's date (W32). Nothing else is.
 */

export type Result =
  | { kind: "number"; value: number }
  /** A date's serial number, from a function whose result is a date (W33). */
  | { kind: "date"; value: number }
  | { kind: "text"; value: string }
  | { kind: "boolean"; value: boolean }
  | { kind: "error"; code: ErrorCode }
  /** Not calculated here: the cell keeps its formula as written (W30). */
  | { kind: "unsupported" };

type Final = Scalar | UnsupportedValue;

/**
 * The most cells the functions of one request for a result may go through (W37). A sheet whose work
 * grows with the square of its rows (8,000 rows, each counting its value in the whole column, and
 * their total) could otherwise hold the page for a minute; past this, the formulas it reaches are shown
 * as written, for the spreadsheet application to calculate, and an edit tries again.
 */
const WORK_BUDGET = 1_000_000;

/** Thrown when a request has gone through its budget; caught where a formula is calculated. */
class OverBudget extends Error {}

/** A cell's place as one number (sheet, row, column): cheap to hash, compare and decode. */
type Key = number;

interface Formula {
  sheet: number;
  row: number;
  column: number;
  node: Node | null;
  /** The cells it refers to one by one. */
  cells: Key[];
  /** The rectangles it refers to. */
  ranges: RangeValue[];
  volatile: boolean;
  date: boolean;
}

interface Model {
  name: string;
  folded: string;
  cells: Record<string, SheetCell>;
  /** Each cell by its place on the sheet (`spot`), for reading a range. */
  bySpot: Map<number, SheetCell>;
  rows: number;
  columns: number;
}

/** The formulas that read a sheet through a range: by column for narrow ranges, else in one list. */
interface RangeReaders {
  byColumn: Map<number, Set<Key>>;
  wide: Set<Key>;
}

const ROW_SPAN = SHEET_LIMITS.rows + 1;
const COLUMN_SPAN = SHEET_LIMITS.columns + 1;
/** A range this many columns wide or narrower is indexed by each of its columns. */
const NARROW = 64;

function keyOf(sheet: number, row: number, column: number): Key {
  return (sheet * ROW_SPAN + row) * COLUMN_SPAN + column;
}

function spotOf(row: number, column: number): number {
  return row * COLUMN_SPAN + column;
}

function placeOf(key: Key): { sheet: number; row: number; column: number } {
  const column = key % COLUMN_SPAN;
  const rest = (key - column) / COLUMN_SPAN;
  const row = rest % ROW_SPAN;
  return { sheet: (rest - row) / ROW_SPAN, row, column };
}

/** The first index in sorted `rows` whose row is at least `row`. */
function firstAtLeast(rows: readonly number[], row: number): number {
  let low = 0;
  let high = rows.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if ((rows[middle] ?? 0) < row) low = middle + 1;
    else high = middle;
  }
  return low;
}

function inside(range: RangeValue, sheet: number, row: number, column: number): boolean {
  return (
    range.sheet === sheet &&
    row >= range.top &&
    row <= range.bottom &&
    column >= range.left &&
    column <= range.right
  );
}

function modelOf(name: string, cells: Record<string, SheetCell>): Model {
  const bySpot = new Map<number, SheetCell>();
  let rows = 0;
  let columns = 0;
  for (const [address, cell] of Object.entries(cells)) {
    const point = pointOf(address);
    if (point === null) continue;
    bySpot.set(spotOf(point.row, point.column), cell);
    rows = Math.max(rows, point.row);
    columns = Math.max(columns, point.column);
  }
  return { name, folded: foldName(name), cells, bySpot, rows, columns };
}

/**
 * Whether a formula's result is a date (W33): a date function's, or a date moved by a number of days
 * (`TODAY()+7`, `DATE(2026,1,1)-1`). Two dates apart are a number of days, as spreadsheets count them.
 * Depth is bounded where the formula is read (`parse.ts`).
 */
function dateLike(node: Node): boolean {
  switch (node.kind) {
    case "call":
      return DATE_FUNCTIONS.has(node.name);
    case "plus":
      return dateLike(node.operand);
    case "binary":
      if (node.operator === "+") return dateLike(node.left) !== dateLike(node.right);
      if (node.operator === "-") return dateLike(node.left) && !dateLike(node.right);
      return false;
    default:
      return false;
  }
}

/** A stored cell's plain value: what a reference to a cell without a formula reads. */
function stored(cell: SheetCell | undefined): Scalar {
  if (cell === undefined) return EMPTY;
  const value = cell.value;
  if (value === null || value === undefined) return EMPTY;
  return value;
}

/** Whether two cells are the same by value (a cell rewritten with what it held is no change). */
function sameCell(a: SheetCell | undefined, b: SheetCell | undefined): boolean {
  if (a === b) return true;
  if (a === undefined || b === undefined) return false;
  return (a.value ?? null) === (b.value ?? null) && (a.formula ?? null) === (b.formula ?? null);
}

export class FormulaEngine {
  private models: Model[] = [];
  private bySheetName = new Map<string, number>();
  private formulas = new Map<Key, Formula>();
  /** For each cell, the formulas that refer to it one by one. */
  private readers = new Map<Key, Set<Key>>();
  /** For each sheet, the formulas that read it through a range. */
  private rangeReaders = new Map<number, RangeReaders>();
  /** For each sheet and column, the rows holding a formula, in order. */
  private placed = new Map<number, Map<number, number[]>>();
  private values = new Map<Key, Final>();
  /** How far any sheet is used: past it, every cell is empty. */
  private usedRows = 0;
  private usedColumns = 0;
  private todaySerial = 0;
  /** Cells gone through by functions in the current request for a result. */
  private spent = 0;

  /** Each formula's precedents, kept until a formula is added or removed anywhere. */
  private precedentsOf = new Map<Key, readonly Key[]>();
  /** Each range's cells as read, kept until the next edit: many formulas read the same column. */
  private rangeCells = new Map<string, Final[]>();
  /** Calls of references and literals only, by what they read, kept until the next edit. */
  private calls = new Map<string, Value>();

  constructor(
    content: SheetContent,
    private readonly now: () => Date = () => new Date(),
    /** Told of anything a formula did that the engine did not expect; the formula is shown as written. */
    private readonly onProblem: (problem: unknown) => void = () => undefined,
  ) {
    this.rebuild(content);
  }

  /** Calculates again after `content` replaced what the engine last read: only what the change reaches. */
  update(content: SheetContent) {
    const names = content.sheets.map((tab) => tab.name);
    if (
      names.length !== this.models.length ||
      names.some((name, index) => this.models[index]?.name !== name)
    ) {
      this.rebuild(content);
      return;
    }
    this.todaySerial = this.today();
    this.rangeCells.clear();
    this.calls.clear();
    const changed: Key[] = [];
    content.sheets.forEach((tab, sheet) => {
      const model = this.models[sheet];
      if (model === undefined || model.cells === tab.cells) return;
      // Compared place by place, through the maps each model built from its own cells.
      const next = modelOf(tab.name, tab.cells);
      this.models[sheet] = next;
      for (const spot of new Set([...model.bySpot.keys(), ...next.bySpot.keys()])) {
        const cell = next.bySpot.get(spot);
        if (sameCell(model.bySpot.get(spot), cell)) continue;
        const column = spot % COLUMN_SPAN;
        const row = (spot - column) / COLUMN_SPAN;
        const key = keyOf(sheet, row, column);
        this.forget(key);
        if (cell?.formula != null) this.read(sheet, row, column, cell.formula, true);
        changed.push(key);
      }
    });
    this.measure();
    for (const [key, formula] of this.formulas) if (formula.volatile) changed.push(key);
    this.invalidate(changed);
  }

  /** The result of the formula in a cell; null where the cell holds no formula. */
  result(sheet: number, address: string): Result | null {
    const point = pointOf(address);
    if (point === null) return null;
    const key = keyOf(sheet, point.row, point.column);
    const formula = this.formulas.get(key);
    if (formula === undefined) return null;
    this.spent = 0;
    const value = this.ensure(key);
    if (isUnsupported(value)) return { kind: "unsupported" };
    if (isError(value)) return { kind: "error", code: value.code };
    if (typeof value === "number") {
      return formula.date && value >= 0 ? { kind: "date", value } : { kind: "number", value };
    }
    if (typeof value === "string") return { kind: "text", value };
    if (typeof value === "boolean") return { kind: "boolean", value };
    return { kind: "number", value: 0 };
  }

  private today(): number {
    const now = this.now();
    return serialOf(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }

  private measure() {
    this.usedRows = Math.max(0, ...this.models.map((model) => model.rows));
    this.usedColumns = Math.max(0, ...this.models.map((model) => model.columns));
  }

  private rebuild(content: SheetContent) {
    this.models = content.sheets.map((tab) => modelOf(tab.name, tab.cells));
    this.bySheetName = new Map(this.models.map((model, index) => [model.folded, index]));
    this.formulas.clear();
    this.readers.clear();
    this.rangeReaders.clear();
    this.placed.clear();
    this.values.clear();
    this.precedentsOf.clear();
    this.rangeCells.clear();
    this.calls.clear();
    this.measure();
    this.todaySerial = this.today();
    this.models.forEach((model, sheet) => {
      for (const [address, cell] of Object.entries(model.cells)) {
        if (cell.formula == null) continue;
        const point = pointOf(address);
        if (point !== null) this.read(sheet, point.row, point.column, cell.formula, false);
      }
    });
    // Placed in any order above, put in order once.
    for (const columns of this.placed.values()) {
      for (const rows of columns.values()) rows.sort((a, b) => a - b);
    }
  }

  /** Reads a cell's formula and notes what it refers to; `inOrder` keeps the placed rows sorted. */
  private read(sheet: number, row: number, column: number, source: string, inOrder: boolean) {
    const key = keyOf(sheet, row, column);
    const node = parseFormula(source);
    const formula: Formula = {
      sheet,
      row,
      column,
      node,
      cells: [],
      ranges: [],
      volatile: false,
      date: node !== null && dateLike(node),
    };
    // The tree is walked with a stack: a formula's depth is bounded, but its breadth is not.
    const pending: Node[] = node === null ? [] : [node];
    while (pending.length > 0) {
      const current = pending.pop();
      if (current === undefined) break;
      switch (current.kind) {
        case "reference": {
          const range = this.resolve(current, sheet);
          if (isError(range)) break;
          if (range.top === range.bottom && range.left === range.right) {
            formula.cells.push(keyOf(range.sheet, range.top, range.left));
          } else {
            formula.ranges.push(range);
          }
          break;
        }
        case "negate":
        case "plus":
        case "percent":
          pending.push(current.operand);
          break;
        case "binary":
        case "intersect":
          pending.push(current.left, current.right);
          break;
        case "call":
          if (VOLATILE.has(current.name)) formula.volatile = true;
          for (const arg of current.args) if (arg !== null) pending.push(arg);
          break;
        default:
          break;
      }
    }
    this.formulas.set(key, formula);
    this.precedentsOf.clear();
    for (const cell of formula.cells) {
      let set = this.readers.get(cell);
      if (set === undefined) {
        set = new Set();
        this.readers.set(cell, set);
      }
      set.add(key);
    }
    for (const range of formula.ranges) {
      const readers = this.rangeReadersOf(range.sheet);
      if (range.right - range.left + 1 > NARROW) {
        readers.wide.add(key);
        continue;
      }
      for (let at = range.left; at <= range.right; at += 1) {
        let set = readers.byColumn.get(at);
        if (set === undefined) {
          set = new Set();
          readers.byColumn.set(at, set);
        }
        set.add(key);
      }
    }
    let columns = this.placed.get(sheet);
    if (columns === undefined) {
      columns = new Map();
      this.placed.set(sheet, columns);
    }
    let rows = columns.get(column);
    if (rows === undefined) {
      rows = [];
      columns.set(column, rows);
    }
    if (inOrder) rows.splice(firstAtLeast(rows, row), 0, row);
    else rows.push(row);
  }

  private rangeReadersOf(sheet: number): RangeReaders {
    let readers = this.rangeReaders.get(sheet);
    if (readers === undefined) {
      readers = { byColumn: new Map(), wide: new Set() };
      this.rangeReaders.set(sheet, readers);
    }
    return readers;
  }

  /** Forgets a cell's formula and what it referred to. */
  private forget(key: Key) {
    const formula = this.formulas.get(key);
    if (formula === undefined) return;
    for (const cell of formula.cells) this.readers.get(cell)?.delete(key);
    for (const range of formula.ranges) {
      const readers = this.rangeReaders.get(range.sheet);
      if (readers === undefined) continue;
      readers.wide.delete(key);
      if (range.right - range.left + 1 > NARROW) continue;
      for (let at = range.left; at <= range.right; at += 1) readers.byColumn.get(at)?.delete(key);
    }
    const rows = this.placed.get(formula.sheet)?.get(formula.column);
    if (rows !== undefined) {
      const index = firstAtLeast(rows, formula.row);
      if (rows[index] === formula.row) rows.splice(index, 1);
    }
    this.formulas.delete(key);
    this.precedentsOf.clear();
  }

  /** Drops the results of the changed cells and of every formula that reads them, transitively. */
  private invalidate(changed: Key[]) {
    const seen = new Set<Key>();
    const queue = [...changed];
    while (queue.length > 0) {
      const key = queue.pop();
      if (key === undefined || seen.has(key)) continue;
      seen.add(key);
      this.values.delete(key);
      for (const reader of this.readers.get(key) ?? []) queue.push(reader);
      const { sheet, row, column } = placeOf(key);
      const readers = this.rangeReaders.get(sheet);
      if (readers === undefined) continue;
      for (const group of [readers.byColumn.get(column), readers.wide]) {
        for (const reader of group ?? []) {
          if (seen.has(reader)) continue;
          const formula = this.formulas.get(reader);
          if (formula?.ranges.some((range) => inside(range, sheet, row, column)) === true) {
            queue.push(reader);
          }
        }
      }
    }
  }

  /** The formulas a formula needs calculated first: those in the cells and ranges it refers to. */
  private precedents(key: Key, formula: Formula): readonly Key[] {
    const known = this.precedentsOf.get(key);
    if (known !== undefined) return known;
    const out = formula.cells.filter((cell) => this.formulas.has(cell));
    for (const range of formula.ranges) {
      const columns = this.placed.get(range.sheet);
      if (columns === undefined) continue;
      const take = (column: number, rows: readonly number[]) => {
        for (let index = firstAtLeast(rows, range.top); index < rows.length; index += 1) {
          const row = rows[index];
          if (row === undefined || row > range.bottom) break;
          out.push(keyOf(range.sheet, row, column));
        }
      };
      if (range.right - range.left + 1 <= columns.size) {
        for (let column = range.left; column <= range.right; column += 1) {
          const rows = columns.get(column);
          if (rows !== undefined) take(column, rows);
        }
      } else {
        for (const [column, rows] of columns) {
          if (column >= range.left && column <= range.right) take(column, rows);
        }
      }
    }
    this.precedentsOf.set(key, out);
    return out;
  }

  /** A formula cell's value, its precedents calculated first, in order, with a stack. */
  private ensure(target: Key): Final {
    const known = this.values.get(target);
    if (known !== undefined) return known;
    // A depth-first walk with an explicit stack: a cell is on the path ("gray") only while its own
    // precedents are being calculated, so a precedent merely waiting its turn is never taken for a cycle.
    const frames: { key: Key; waiting: readonly Key[]; next: number }[] = [];
    const onPath = new Map<Key, number>();
    const open = (key: Key) => {
      const formula = this.formulas.get(key);
      if (formula === undefined) return;
      onPath.set(key, frames.length);
      frames.push({ key, waiting: this.precedents(key, formula), next: 0 });
    };
    open(target);
    while (frames.length > 0) {
      const frame = frames.at(-1);
      if (frame === undefined) break;
      if (this.values.has(frame.key)) {
        // Already settled: a member of a cycle found below it.
        frames.pop();
        onPath.delete(frame.key);
        continue;
      }
      const other = frame.waiting[frame.next];
      if (other !== undefined) {
        frame.next += 1;
        if (this.values.has(other)) continue;
        const depth = onPath.get(other);
        if (depth !== undefined) {
          // Every cell from the one met again to this one is in the cycle.
          for (let index = depth; index < frames.length; index += 1) {
            const member = frames[index];
            if (member !== undefined) this.values.set(member.key, error("#CIRC!"));
          }
          continue;
        }
        open(other);
        continue;
      }
      const formula = this.formulas.get(frame.key);
      this.values.set(frame.key, formula === undefined ? EMPTY : this.calculate(formula));
      frames.pop();
      onPath.delete(frame.key);
    }
    return this.values.get(target) ?? error("#CIRC!");
  }

  private calculate(formula: Formula): Final {
    if (formula.node === null) return UNSUPPORTED;
    try {
      const value = this.evaluate(formula.node, formula.sheet);
      const single = this.single(value);
      // A formula that reads an empty cell shows 0, as Excel's does.
      return isEmpty(single) ? 0 : single;
    } catch (problem) {
      // Past the request's budget, or anything a formula does that was not expected: the sheet stays
      // open and the formula is shown as written; only the unexpected is reported.
      if (!(problem instanceof OverBudget)) this.onProblem(problem);
      return UNSUPPORTED;
    }
  }

  /** A cell's value as a reference reads it. */
  private cell(sheet: number, row: number, column: number): Final {
    const key = keyOf(sheet, row, column);
    if (this.formulas.has(key)) return this.ensure(key);
    return stored(this.models[sheet]?.bySpot.get(spotOf(row, column)));
  }

  /** A reference's rectangle, on its sheet; `#REF!` for a sheet that does not exist. */
  private resolve(
    node: Extract<Node, { kind: "reference" }>,
    own: number,
  ): RangeValue | ReturnType<typeof error> {
    let sheet = own;
    if (node.sheet !== null) {
      const found = this.bySheetName.get(foldName(node.sheet));
      if (found === undefined) return error("#REF!");
      sheet = found;
    }
    const top = node.start.row ?? 1;
    const bottom = node.end.row ?? SHEET_LIMITS.rows;
    const left = node.start.column ?? 1;
    const right = node.end.column ?? SHEET_LIMITS.columns;
    return {
      kind: "range",
      sheet,
      top: Math.min(top, bottom),
      bottom: Math.max(top, bottom),
      left: Math.min(left, right),
      right: Math.max(left, right),
    };
  }

  /** How far a range is read cell by cell: as far as any sheet is used, since past that all is empty. */
  private extent(range: RangeValue): { bottom: number; right: number } {
    return {
      bottom: Math.min(range.bottom, this.usedRows),
      right: Math.min(range.right, this.usedColumns),
    };
  }

  /** A value as one value: a one-cell range is that cell; a larger range or an array is not one value here. */
  private single(value: Value): Final {
    if (typeof value !== "object") return value;
    if (value.kind === "range") {
      if (value.top === value.bottom && value.left === value.right) {
        return this.cell(value.sheet, value.top, value.left);
      }
      return UNSUPPORTED;
    }
    if (value.kind === "array") {
      const only =
        value.rows.length === 1 && value.rows[0]?.length === 1 ? value.rows[0][0] : undefined;
      return only ?? UNSUPPORTED;
    }
    return value;
  }

  private evaluate(node: Node, sheet: number): Value {
    switch (node.kind) {
      case "number":
        return numberResult(node.value);
      case "text":
        return textResult(node.value);
      case "boolean":
        return node.value;
      case "error":
        return error(node.code);
      case "array":
        return { kind: "array", rows: node.rows };
      case "reference":
        return this.resolve(node, sheet);
      case "name":
        return error("#NAME?");
      case "unsupported":
        return UNSUPPORTED;
      case "negate":
      case "plus":
      case "percent": {
        const operand = this.single(this.evaluate(node.operand, sheet));
        if (isUnsupported(operand)) return operand;
        if (node.kind === "plus") return operand;
        const value = toNumber(operand);
        if (isError(value)) return value;
        return numberResult(node.kind === "negate" ? -value : value / 100);
      }
      case "intersect": {
        const left = this.evaluate(node.left, sheet);
        const right = this.evaluate(node.right, sheet);
        if (typeof left !== "object" || left.kind !== "range") return error("#VALUE!");
        if (typeof right !== "object" || right.kind !== "range") return error("#VALUE!");
        const top = Math.max(left.top, right.top);
        const bottom = Math.min(left.bottom, right.bottom);
        const leftmost = Math.max(left.left, right.left);
        const rightmost = Math.min(left.right, right.right);
        if (left.sheet !== right.sheet || top > bottom || leftmost > rightmost)
          return error("#NULL!");
        return { kind: "range", sheet: left.sheet, top, bottom, left: leftmost, right: rightmost };
      }
      case "binary":
        return this.binary(node.operator, node.left, node.right, sheet);
      case "call":
        return this.call(node.name, node.args, sheet);
      default:
        return UNSUPPORTED;
    }
  }

  private binary(operator: string, leftNode: Node, rightNode: Node, sheet: number): Value {
    const left = this.single(this.evaluate(leftNode, sheet));
    const right = this.single(this.evaluate(rightNode, sheet));
    if (isUnsupported(left)) return left;
    if (isUnsupported(right)) return right;
    if (operator === "&") {
      const a = toText(left);
      if (isError(a)) return a;
      const b = toText(right);
      if (isError(b)) return b;
      return textResult(a + b);
    }
    if (["=", "<>", "<", ">", "<=", ">="].includes(operator)) {
      const comparison = compare(left, right);
      if (typeof comparison !== "number") return comparison;
      switch (operator) {
        case "=":
          return comparison === 0;
        case "<>":
          return comparison !== 0;
        case "<":
          return comparison < 0;
        case ">":
          return comparison > 0;
        case "<=":
          return comparison <= 0;
        default:
          return comparison >= 0;
      }
    }
    const a = toNumber(left);
    if (isError(a)) return a;
    const b = toNumber(right);
    if (isError(b)) return b;
    switch (operator) {
      case "+":
        return numberResult(a + b);
      case "-":
        return numberResult(a - b);
      case "*":
        return numberResult(a * b);
      case "/":
        return b === 0 ? error("#DIV/0!") : numberResult(a / b);
      case "^":
        return power(a, b);
      default:
        return error("#VALUE!");
    }
  }

  private call(name: string, nodes: readonly (Node | null)[], sheet: number): Value {
    const fn = FUNCTIONS.get(name);
    if (fn === undefined) return EXCEL_FUNCTIONS.has(name) ? UNSUPPORTED : error("#NAME?");
    // A call of references and literals only gives the same value wherever it is written, until the
    // next edit: `SUM(A:A)` in 8,000 rows is calculated once, not 8,000 times.
    const signature = VOLATILE.has(name) ? null : this.signature(name, nodes, sheet);
    if (signature !== null) {
      const known = this.calls.get(signature);
      if (known !== undefined) return known;
      const value = this.invoke(fn, nodes, sheet);
      this.calls.set(signature, value);
      return value;
    }
    return this.invoke(fn, nodes, sheet);
  }

  /** A call's arguments as text where every one is a reference or a literal; else null. */
  private signature(name: string, nodes: readonly (Node | null)[], sheet: number): string | null {
    const parts: string[] = [name];
    for (const node of nodes) {
      if (node === null) parts.push("_");
      else if (node.kind === "number" || node.kind === "boolean") parts.push(String(node.value));
      else if (node.kind === "text") parts.push(JSON.stringify(node.value));
      else if (node.kind === "reference") {
        const range = this.resolve(node, sheet);
        if (isError(range)) return null;
        parts.push(`${range.sheet}:${range.top}:${range.left}:${range.bottom}:${range.right}`);
      } else return null;
    }
    return parts.join("|");
  }

  private invoke(fn: Fn, nodes: readonly (Node | null)[], sheet: number): Value {
    const evaluated = new Map<number, Value>();
    const raw = (index: number): Value => {
      const known = evaluated.get(index);
      if (known !== undefined) return known;
      const node = nodes[index];
      const value = node === null || node === undefined ? EMPTY : this.evaluate(node, sheet);
      evaluated.set(index, value);
      return value;
    };
    const args: Args = {
      count: nodes.length,
      omitted: (index) => index >= nodes.length || nodes[index] === null,
      raw,
      scalar: (index) => this.single(raw(index)),
      cells: (range) => this.cells(range),
      size: (range) => {
        const { bottom, right } = this.extent(range);
        return {
          rows: Math.max(0, bottom - range.top + 1),
          columns: Math.max(0, right - range.left + 1),
        };
      },
      beyond: (range) => {
        const { bottom, right } = this.extent(range);
        const read = Math.max(0, bottom - range.top + 1) * Math.max(0, right - range.left + 1);
        return (range.bottom - range.top + 1) * (range.right - range.left + 1) - read;
      },
      block: (range, rows, columns) => this.block(range, rows, columns),
      at: (range, row, column) => this.cell(range.sheet, range.top + row, range.left + column),
      today: () => this.todaySerial,
    };
    return fn(args);
  }

  private cells(range: RangeValue): Final[] {
    const { bottom, right } = this.extent(range);
    return this.block(
      range,
      Math.max(0, bottom - range.top + 1),
      Math.max(0, right - range.left + 1),
    );
  }

  /** A block of cells from a range's top-left, in reading order, read once until the next edit. */
  private block(range: RangeValue, rows: number, columns: number): Final[] {
    const name = `${range.sheet}:${range.top}:${range.left}:${rows}:${columns}`;
    // Charged before it is read: no read happens past the request's budget.
    this.charge(rows * columns);
    const known = this.rangeCells.get(name);
    if (known !== undefined) return known;
    const out: Final[] = [];
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        out.push(this.cell(range.sheet, range.top + row, range.left + column));
      }
    }
    // Every cell is settled as it is read (`cell` calculates a formula first), and nothing settled
    // changes before the next edit, which clears this.
    this.rangeCells.set(name, out);
    return out;
  }

  /** Counts the cells a function is about to go through against the request's budget (W37). */
  private charge(count: number) {
    this.spent += count;
    if (this.spent > WORK_BUDGET) throw new OverBudget();
  }
}
