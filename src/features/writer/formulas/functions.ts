import {
  ATAN2,
  CEILING,
  COMBIN,
  CORREL,
  FACT,
  FLOOR,
  INTERCEPT,
  PERCENTILE,
  PERMUT,
  PROPER,
  QUARTILE,
  SLOPE,
} from "@formulajs/formulajs";
import {
  compare,
  EMPTY,
  error,
  type ErrorValue,
  isEmpty,
  isError,
  isUnsupported,
  LITERAL_ERRORS,
  LONGEST_TEXT,
  numberResult,
  numberText,
  type RangeValue,
  type Scalar,
  textNumber,
  textResult,
  toBoolean,
  toNumber,
  toText,
  UNSUPPORTED,
  type UnsupportedValue,
  type Value,
} from "./values";

/**
 * The functions this app calculates (31-writer-architecture.md §17.11, W31), by name. Excel's own rules
 * for what an argument counts as are kept here, not left to a library: a number, boolean or numeric text
 * written into a call counts; in a reference or an array constant, only numbers do (text and booleans are
 * skipped); an error anywhere is the result. `@formulajs/formulajs` then computes what is purely
 * arithmetic over the values so collected: statistics, combinatorics, trigonometry, proper case. Each
 * function is looked up in a `Map`; a name never indexes an object.
 */

/** What a function is given: its arguments, read only when it asks, and the sheet it can read. */
export interface Args {
  readonly count: number;
  /** Whether argument `index` was left out (`SUM(1,,2)`) or not given. */
  omitted(index: number): boolean;
  /** Argument `index` as written: a reference stays a range, an array constant an array. */
  raw(index: number): Value;
  /** Argument `index` as one value: a one-cell reference is its value; a larger one is `#VALUE!`. */
  scalar(index: number): Scalar | UnsupportedValue;
  /** A range's cells in reading order, empty ones included, within what the sheet uses. */
  cells(range: RangeValue): readonly (Scalar | UnsupportedValue)[];
  /** A range's size, clamped to what the sheet uses: what lookups and positions count over. */
  size(range: RangeValue): { rows: number; columns: number };
  /** How many of a range's cells lie past what the sheet uses, and so are empty and not read. */
  beyond(range: RangeValue): number;
  /** The cells of a block `rows` × `columns` from a range's top-left, in reading order (not clamped). */
  block(range: RangeValue, rows: number, columns: number): readonly (Scalar | UnsupportedValue)[];
  /** The cell at a 0-based position inside a range (not clamped). */
  at(range: RangeValue, row: number, column: number): Scalar | UnsupportedValue;
  /** Today's date as a serial number, in the student's own day. */
  today(): number;
}

export type Fn = (args: Args) => Value;

type Problem = ErrorValue | UnsupportedValue;

function isProblem(value: unknown): value is Problem {
  return (
    typeof value === "object" &&
    value !== null &&
    "kind" in value &&
    (value.kind === "error" || value.kind === "unsupported")
  );
}

/** A formulajs result (or one of ours) as a value: its `Error` is the error it names, a number is held to Excel's range. */
function fromLibrary(result: unknown): Value {
  // One of ours (`kth`, `modeOf` …) passes through as it is.
  if (isProblem(result)) return result;
  if (result instanceof Error) {
    const code = LITERAL_ERRORS.get(result.message);
    return code === undefined ? error("#VALUE!") : error(code);
  }
  if (typeof result === "number") return numberResult(result);
  if (typeof result === "string") return textResult(result);
  if (typeof result === "boolean") return result;
  return error("#VALUE!");
}

// ------------------------------------------------------------------------ Collecting ---

/** The values an argument holds, and whether they came from a reference or array (`listed`). */
function valuesOf(
  args: Args,
  index: number,
): { values: readonly (Scalar | UnsupportedValue)[]; listed: boolean } {
  const raw = args.raw(index);
  if (typeof raw === "object" && raw.kind === "range")
    return { values: args.cells(raw), listed: true };
  if (typeof raw === "object" && raw.kind === "array")
    return { values: raw.rows.flat(), listed: true };
  return { values: [raw], listed: false };
}

/**
 * The numbers the arguments hold, as SUM, AVERAGE, MIN and the statistics read them; or the first error.
 * Written into the call: numbers, booleans (1, 0) and numeric text count, other text is `#VALUE!`, an
 * omitted argument is 0. In a reference or array: numbers only.
 */
function numbers(args: Args, from = 0, to = args.count): number[] | Problem {
  const out: number[] = [];
  for (let index = from; index < to; index += 1) {
    if (args.omitted(index)) {
      out.push(0);
      continue;
    }
    const { values, listed } = valuesOf(args, index);
    for (const value of values) {
      if (isProblem(value)) return value;
      if (typeof value === "number") out.push(value);
      else if (!listed) {
        if (typeof value === "boolean") out.push(value ? 1 : 0);
        else if (typeof value === "string") {
          const parsed = textNumber(value);
          if (parsed === null) return error("#VALUE!");
          out.push(parsed);
        }
      }
    }
  }
  return out;
}

/** One argument as a number (`toNumber`), or its problem. */
function number(args: Args, index: number, fallback?: number): number | Problem {
  if (args.omitted(index)) {
    if (fallback !== undefined) return fallback;
    return 0;
  }
  const value = args.scalar(index);
  if (isProblem(value)) return value;
  return toNumber(value);
}

function text(args: Args, index: number, fallback?: string): string | Problem {
  if (args.omitted(index)) return fallback ?? "";
  const value = args.scalar(index);
  if (isProblem(value)) return value;
  return toText(value);
}

function bool(args: Args, index: number, fallback: boolean): boolean | Problem {
  if (args.omitted(index)) return fallback;
  const value = args.scalar(index);
  if (isProblem(value)) return value;
  return toBoolean(value);
}

/** Calls `compute` with the arguments' numbers; any problem in them is the result. */
function overNumbers(args: Args, compute: (list: number[]) => Value): Value {
  const list = numbers(args);
  return isProblem(list) ? list : compute(list);
}

function needs(args: Args, least: number, most: number): ErrorValue | null {
  return args.count < least || args.count > most ? error("#VALUE!") : null;
}

/** A unary numeric function: its argument read as a number, its result held to Excel's range. */
function numeric(compute: (value: number) => number | ErrorValue): Fn {
  return (args) => {
    const arity = needs(args, 1, 1);
    if (arity !== null) return arity;
    const value = number(args, 0);
    if (isProblem(value)) return value;
    const result = compute(value);
    return typeof result === "number" ? numberResult(result) : result;
  };
}

// ------------------------------------------------------------------------ Rounding ---

/** `value` rounded to `digits` decimals, halves away from zero, without binary-fraction drift. */
function roundTo(value: number, digits: number, mode: "half" | "up" | "down"): number {
  const places = Math.trunc(digits);
  // Past what a number holds, rounding changes nothing (or leaves nothing).
  if (places > 300) return value;
  if (places < -308) return 0;
  const sign = value < 0 ? -1 : 1;
  const magnitude = Math.abs(value);
  const shifted = shift(magnitude, places);
  const rounded =
    mode === "half"
      ? Math.round(Number(shifted.toPrecision(15)))
      : mode === "up"
        ? Math.ceil(Number(shifted.toPrecision(15)))
        : Math.floor(Number(shifted.toPrecision(15)));
  return sign * shift(rounded, -places);
}

/** `value` × 10^`places`, exactly as its decimal digits read (`1e-7` shifted by 2 is `1e-5`). */
function shift(value: number, places: number): number {
  const [digits = "0", exponent = "0"] = value.toExponential().split("e");
  return Number(`${digits}e${Number(exponent) + places}`);
}

function rounding(mode: "half" | "up" | "down"): Fn {
  return (args) => {
    const arity = needs(args, 1, 2);
    if (arity !== null) return arity;
    const value = number(args, 0);
    if (isProblem(value)) return value;
    const digits = number(args, 1, 0);
    if (isProblem(digits)) return digits;
    return numberResult(roundTo(value, digits, mode));
  };
}

// ------------------------------------------------------------------------ Criteria ---

type Piece = { kind: "any" } | { kind: "one" } | { kind: "char"; value: string };
/** A piece of fixed length: `?` or one character. */
type Fixed = Exclude<Piece, { kind: "any" }>;

/** Text with `*`, `?` and `~` as Excel's wildcards, read into pieces, each character case-folded. */
function piecesOf(pattern: string): Piece[] {
  const out: Piece[] = [];
  for (let index = 0; index < pattern.length; index += 1) {
    const character = pattern.charAt(index);
    if (character === "~" && index + 1 < pattern.length) {
      index += 1;
      out.push({ kind: "char", value: pattern.charAt(index).toLowerCase() });
    } else if (character === "*") out.push({ kind: "any" });
    else if (character === "?") out.push({ kind: "one" });
    else out.push({ kind: "char", value: character.toLowerCase() });
  }
  return out;
}

/**
 * Where a wildcard pattern matches `subject`, regardless of case: the whole of it (`whole`), or, for
 * SEARCH, the earliest start at or after `from` of a match that may end anywhere.
 */
function globMatch(
  pattern: readonly Piece[],
  subject: string,
  whole: boolean,
  from = 0,
): number | null {
  // Fixed-length segments between the `*`s, each `?` or a character; the text case-folded alike.
  const segments: Fixed[][] = [[]];
  for (const piece of pattern) {
    if (piece.kind === "any") segments.push([]);
    else segments.at(-1)?.push(piece);
  }
  const folded = Array.from({ length: subject.length }, (_, index) => {
    const character = subject.charAt(index);
    const lower = character.toLowerCase();
    return lower.length === 1 ? lower : character;
  }).join("");
  const at = (segment: readonly Fixed[], position: number) =>
    position + segment.length <= folded.length &&
    segment.every(
      (piece, offset) => piece.kind === "one" || piece.value === folded.charAt(position + offset),
    );
  // The first place at or after `start` a segment fits: the native search where it has no `?`.
  const find = (segment: readonly Fixed[], start: number): number => {
    if (segment.every((piece) => piece.kind === "char")) {
      return folded.indexOf(
        segment.map((piece) => (piece.kind === "char" ? piece.value : "")).join(""),
        start,
      );
    }
    for (let position = start; position + segment.length <= folded.length; position += 1) {
      if (at(segment, position)) return position;
    }
    return -1;
  };
  // Each segment taken at the earliest place it fits after the one before: for `*` and `?` this finds
  // a match whenever there is one, in time near the folded's length.
  const follows = (segmentsLeft: readonly Fixed[][], start: number): number | null => {
    let position = start;
    for (const segment of segmentsLeft) {
      const found = find(segment, position);
      if (found < 0) return null;
      position = found + segment.length;
    }
    return position;
  };
  const first = segments[0] ?? [];
  if (whole) {
    if (segments.length === 1)
      return folded.length - from === first.length && at(first, from) ? from : null;
    if (!at(first, from)) return null;
    const last = segments.at(-1) ?? [];
    const end = follows(segments.slice(1, -1), from + first.length);
    const lastStart = folded.length - last.length;
    return end !== null && lastStart >= end && at(last, lastStart) ? from : null;
  }
  // SEARCH: the earliest start of a match that may end anywhere. Only the first segment's earliest
  // place needs trying: the rest, if it cannot follow from there, cannot follow from any later start.
  const start = first.length === 0 ? from : find(first, from);
  if (start < 0) return null;
  return follows(segments.slice(1), start + first.length) === null ? null : start;
}

/** The longest criterion, looked-up text or SEARCH text Excel reads (255 characters); past it, `#VALUE!`. */
const LONGEST_CRITERION = 255;

/** A test of whole text against a wildcard pattern, regardless of case. */
function wildcard(pattern: string): (subject: string) => boolean {
  const read = piecesOf(pattern);
  return (subject) => globMatch(read, subject, true) !== null;
}

/** A criterion (`">4"`, `"<>a"`, `"b*"`, 4, TRUE) as a test of one cell's value, as COUNTIF reads it. */
function criterion(value: Scalar): (cell: Scalar) => boolean {
  // A number or boolean criterion is read as its text would be: COUNTIF(A:A,5) is COUNTIF(A:A,"5").
  if (typeof value === "number") return criterion(numberText(value));
  if (typeof value === "boolean") return criterion(value ? "TRUE" : "FALSE");
  if (isError(value)) return (cell) => isError(cell) && cell.code === value.code;
  const textValue = isEmpty(value) ? "" : value;
  const match = /^(<=|>=|<>|<|>|=)?([\s\S]*)$/.exec(textValue);
  const operator = match?.[1] ?? "=";
  const operand = match?.[2] ?? "";
  const asNumber = textNumber(operand);
  const upper = operand.toUpperCase();
  const asBoolean = upper === "TRUE" ? true : upper === "FALSE" ? false : null;
  const test = (comparison: number) =>
    operator === "<"
      ? comparison < 0
      : operator === ">"
        ? comparison > 0
        : operator === "<="
          ? comparison <= 0
          : operator === ">="
            ? comparison >= 0
            : operator === "<>"
              ? comparison !== 0
              : comparison === 0;
  if (operand === "") {
    // "=" (or "") matches empty cells and empty text; "<>" every cell with something in it.
    return (cell) =>
      operator === "<>"
        ? !isEmpty(cell) && cell !== ""
        : operator === "=" && (isEmpty(cell) || cell === "");
  }
  if (asNumber !== null) {
    return (cell) => {
      const cellNumber =
        typeof cell === "number" ? cell : typeof cell === "string" ? textNumber(cell) : null;
      if (cellNumber === null) return operator === "<>";
      const comparison = compare(cellNumber, asNumber);
      return typeof comparison === "number" && test(comparison);
    };
  }
  if (asBoolean !== null) {
    return (cell) => {
      if (typeof cell !== "boolean") return operator === "<>";
      const comparison = compare(cell, asBoolean);
      return typeof comparison === "number" && test(comparison);
    };
  }
  if (operator === "=" || operator === "<>") {
    const pattern = wildcard(operand);
    return (cell) => {
      const matches = typeof cell === "string" && pattern(cell);
      return operator === "=" ? matches : !matches;
    };
  }
  return (cell) => {
    if (typeof cell !== "string") return false;
    const comparison = compare(cell, operand);
    return typeof comparison === "number" && test(comparison);
  };
}

/** A range's cells as a list, or the problem among them. */
function listOf(args: Args, index: number): (Scalar | UnsupportedValue)[] | Problem {
  const raw = args.raw(index);
  if (isProblem(raw)) return raw;
  if (typeof raw === "object" && raw.kind === "range") return [...args.cells(raw)];
  if (typeof raw === "object" && raw.kind === "array") return raw.rows.flat();
  return [raw];
}

type Cells = readonly (Scalar | UnsupportedValue)[];

/** A range's full shape; an array's; one value is 1 × 1. */
function shapeOf(raw: Value): { rows: number; columns: number } {
  if (typeof raw === "object" && raw.kind === "range") {
    return { rows: raw.bottom - raw.top + 1, columns: raw.right - raw.left + 1 };
  }
  if (typeof raw === "object" && raw.kind === "array") {
    return { rows: raw.rows.length, columns: raw.rows[0]?.length ?? 0 };
  }
  return { rows: 1, columns: 1 };
}

/**
 * Arguments read side by side, position by position (SUMIFS, SUMPRODUCT, CORREL …): each must have
 * the first's shape (else null), or, where `resized` names it, takes the first's shape from its own
 * top-left, as SUMIF's sum range does. Every range is read to the same depth, as far as any of them
 * reaches into what the sheet uses; the cells past that are empty, counted in `beyond`, never read.
 */
function paired(
  args: Args,
  indexes: readonly number[],
  resized: number | null = null,
): { lists: Cells[]; beyond: number } | Problem | null {
  const raws: Value[] = [];
  for (const index of indexes) {
    const raw = args.raw(index);
    if (isProblem(raw)) return raw;
    raws.push(raw);
  }
  const first = raws[0];
  if (first === undefined) return null;
  const shape = shapeOf(first);
  let rows = 0;
  let columns = 0;
  let clampable = true;
  for (const [position, raw] of raws.entries()) {
    const own = shapeOf(raw);
    const sameShape = own.rows === shape.rows && own.columns === shape.columns;
    if (indexes[position] !== resized && !sameShape) return null;
    if (typeof raw === "object" && raw.kind === "range") {
      const size = args.size(raw);
      rows = Math.max(rows, size.rows);
      columns = Math.max(columns, size.columns);
    } else {
      clampable = false;
    }
  }
  // An array (or one value) is read whole, and the ranges beside it to its size.
  if (!clampable) {
    rows = shape.rows;
    columns = shape.columns;
  }
  rows = Math.min(rows, shape.rows);
  columns = Math.min(columns, shape.columns);
  const lists: Cells[] = raws.map((raw) => {
    if (typeof raw === "object" && raw.kind === "range") return args.block(raw, rows, columns);
    if (typeof raw === "object" && raw.kind === "array") return raw.rows.flat();
    return [raw];
  });
  return { lists, beyond: shape.rows * shape.columns - rows * columns };
}

/**
 * The cells of the ranges in `pairs` (range, criterion …) that meet every criterion, by position; and
 * the values at those positions of `target` (or of the first range). `beyond` counts the unread empty
 * cells past what the sheet uses when every criterion accepts an empty cell (COUNTIFS counts them).
 */
function conditional(
  args: Args,
  target: number | null,
  pairsFrom: number,
): { met: Scalar[]; beyond: number } | Problem {
  const indexes: number[] = [];
  const tests: ((cell: Scalar) => boolean)[] = [];
  for (let index = pairsFrom; index + 1 < args.count; index += 2) {
    const wanted = args.scalar(index + 1);
    if (isProblem(wanted)) return wanted;
    if (typeof wanted === "string" && wanted.length > LONGEST_CRITERION) return error("#VALUE!");
    indexes.push(index);
    tests.push(criterion(wanted));
  }
  if (indexes.length === 0) return error("#VALUE!");
  // SUMIF's and AVERAGEIF's sum range (after the pair) takes the criteria range's shape; the …IFS
  // functions' (before the pairs) must have it.
  const resized = target !== null && target > pairsFrom ? target : null;
  const read = paired(args, target === null ? indexes : [...indexes, target], resized);
  if (read === null) return error("#VALUE!");
  if (isProblem(read)) return read;
  const ranges = read.lists.slice(0, indexes.length);
  const first = ranges[0];
  const source = target === null ? first : read.lists[indexes.length];
  if (first === undefined || source === undefined) return error("#VALUE!");
  const met: Scalar[] = [];
  for (let position = 0; position < first.length; position += 1) {
    const ok = ranges.every((cells, which) => {
      const cell = cells[position];
      return cell !== undefined && !isUnsupported(cell) && (tests[which]?.(cell) ?? false);
    });
    if (!ok) continue;
    const value = source[position] ?? EMPTY;
    if (isUnsupported(value)) return value;
    met.push(value);
  }
  const blankMet = tests.every((test) => test(EMPTY));
  return { met, beyond: blankMet ? read.beyond : 0 };
}

/**
 * How many cells COUNTIF and COUNTIFS count: those read that meet every criterion, and, when every
 * criterion accepts an empty cell, the cells of a whole-column (or whole-row) range past what the sheet
 * uses, which are empty and never read.
 */
function counted(args: Args): number | Problem {
  const result = conditional(args, null, 0);
  return isProblem(result) ? result : result.met.length + result.beyond;
}

function sumOf(met: Scalar[]): number | ErrorValue {
  let sum = 0;
  for (const value of met) {
    if (isError(value)) return value;
    if (typeof value === "number") sum += value;
  }
  return sum;
}

// ------------------------------------------------------------------------ Lookup ---

/** Whether a looked-up value equals a cell, as an exact lookup reads it (text with wildcards). */
function exactly(wanted: Scalar): (cell: Scalar | UnsupportedValue) => boolean {
  if (typeof wanted === "string" && /[*?~]/.test(wanted)) {
    const pattern = wildcard(wanted);
    return (cell) => typeof cell === "string" && pattern(cell);
  }
  return (cell) =>
    !isUnsupported(cell) &&
    !isEmpty(cell) &&
    typeof cell === typeof wanted &&
    compare(cell, wanted) === 0;
}

/**
 * The position of the last cell no greater than `wanted` (of its own kind), as an approximate lookup over
 * sorted values finds it; -1 when there is none.
 */
function approximate(
  cells: (Scalar | UnsupportedValue)[],
  wanted: Scalar,
  descending: boolean,
): number {
  let found = -1;
  for (let position = 0; position < cells.length; position += 1) {
    const cell = cells[position];
    if (cell === undefined || isUnsupported(cell) || isEmpty(cell) || isError(cell)) continue;
    if (typeof cell !== typeof wanted) continue;
    const comparison = compare(cell, wanted);
    if (typeof comparison !== "number") continue;
    if (descending ? comparison >= 0 : comparison <= 0) found = position;
    else break;
  }
  return found;
}

function lookup(args: Args, vertical: boolean): Value {
  const arity = needs(args, 3, 4);
  if (arity !== null) return arity;
  const wanted = args.scalar(0);
  if (isProblem(wanted)) return wanted;
  if (typeof wanted === "string" && wanted.length > LONGEST_CRITERION) return error("#VALUE!");
  const table = args.raw(1);
  if (typeof table !== "object" || (table.kind !== "range" && table.kind !== "array")) {
    return error("#VALUE!");
  }
  const offset = number(args, 2);
  if (isProblem(offset)) return offset;
  const approximateMatch = bool(args, 3, true);
  if (isProblem(approximateMatch)) return approximateMatch;
  const index = Math.trunc(offset);
  if (index < 1) return error("#VALUE!");
  const size =
    table.kind === "range"
      ? args.size(table)
      : { rows: table.rows.length, columns: table.rows[0]?.length ?? 0 };
  const along = vertical ? size.rows : size.columns;
  const across = vertical ? size.columns : size.rows;
  if (index > across && table.kind === "array") return error("#REF!");
  const read = (position: number, which: number): Scalar | UnsupportedValue => {
    const row = vertical ? position : which;
    const column = vertical ? which : position;
    return table.kind === "range"
      ? args.at(table, row, column)
      : (table.rows[row]?.[column] ?? error("#REF!"));
  };
  const keys = Array.from({ length: along }, (_, position) => read(position, 0));
  const position = approximateMatch
    ? approximate(keys, wanted, false)
    : keys.findIndex(exactly(wanted));
  if (position < 0) return error("#N/A");
  if (table.kind === "range") {
    const width = vertical ? table.right - table.left + 1 : table.bottom - table.top + 1;
    if (index > width) return error("#REF!");
  }
  const result = read(position, index - 1);
  return isEmpty(result) ? 0 : result;
}

// ------------------------------------------------------------------------ Dates ---

const DAY = 86_400_000;
/** Day 0 of Excel's 1900 date system, counted as Excel does from 1 March 1900 on (serial 61). */
const EPOCH = Date.UTC(1899, 11, 30);

/** A date's serial number in Excel's 1900 system, which counts a 29 February 1900 that never was. */
/** 31 December 9999, Excel's last date. */
const LAST_SERIAL = 2_958_465;

export function serialOf(year: number, month: number, day: number): number {
  // From the first of the month, then the days: Excel's February 1900 has a 29th, so counting days
  // from the first gives its serials on both sides of it (DATE(1900,2,29) and DATE(1900,3,0) are 60).
  const first = Math.round((Date.UTC(year, month - 1, 1) - EPOCH) / DAY);
  // Before 1 March 1900 Excel's serials are one lower than the days since its epoch.
  return (first < 61 ? first - 1 : first) + day - 1;
}

/** A serial number's date, or null outside Excel's dates (before 1900, after 9999). */
export function dateOf(serial: number): { year: number; month: number; day: number } | null {
  const whole = Math.floor(serial);
  if (whole < 1 || whole > LAST_SERIAL) return null;
  // Serial 60 is the 29 February 1900 Excel counts; 59 and below are one day further from the epoch.
  if (whole === 60) return { year: 1900, month: 2, day: 29 };
  const date = new Date(EPOCH + (whole < 60 ? whole + 1 : whole) * DAY);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function datePart(part: "year" | "month" | "day"): Fn {
  return (args) => {
    const arity = needs(args, 1, 1);
    if (arity !== null) return arity;
    const serial = number(args, 0);
    if (isProblem(serial)) return serial;
    if (serial === 0) return part === "year" ? 1900 : part === "month" ? 1 : 0;
    const date = dateOf(serial);
    return date === null ? error("#NUM!") : date[part];
  };
}

// ------------------------------------------------------------------------ The library ---

const MATH: [string, Fn][] = [
  ["SUM", (args) => overNumbers(args, (list) => numberResult(list.reduce((a, b) => a + b, 0)))],
  ["PRODUCT", (args) => overNumbers(args, (list) => numberResult(list.reduce((a, b) => a * b, 1)))],
  [
    "SUMSQ",
    (args) => overNumbers(args, (list) => numberResult(list.reduce((a, b) => a + b * b, 0))),
  ],
  ["ABS", numeric(Math.abs)],
  ["SQRT", numeric((value) => (value < 0 ? error("#NUM!") : Math.sqrt(value)))],
  ["EXP", numeric(Math.exp)],
  ["LN", numeric((value) => (value <= 0 ? error("#NUM!") : Math.log(value)))],
  ["LOG10", numeric((value) => (value <= 0 ? error("#NUM!") : Math.log10(value)))],
  [
    "LOG",
    (args) => {
      const arity = needs(args, 1, 2);
      if (arity !== null) return arity;
      const value = number(args, 0);
      if (isProblem(value)) return value;
      const base = number(args, 1, 10);
      if (isProblem(base)) return base;
      if (value <= 0 || base <= 0) return error("#NUM!");
      if (base === 1) return error("#DIV/0!");
      return numberResult(Math.log(value) / Math.log(base));
    },
  ],
  ["PI", (args) => needs(args, 0, 0) ?? Math.PI],
  ["SIGN", numeric(Math.sign)],
  ["INT", numeric(Math.floor)],
  [
    "TRUNC",
    (args) => {
      const arity = needs(args, 1, 2);
      if (arity !== null) return arity;
      const value = number(args, 0);
      if (isProblem(value)) return value;
      const digits = number(args, 1, 0);
      if (isProblem(digits)) return digits;
      return numberResult(roundTo(value, digits, "down"));
    },
  ],
  ["ROUND", rounding("half")],
  ["ROUNDUP", rounding("up")],
  ["ROUNDDOWN", rounding("down")],
  [
    "MOD",
    (args) => {
      const arity = needs(args, 2, 2);
      if (arity !== null) return arity;
      const value = number(args, 0);
      if (isProblem(value)) return value;
      const divisor = number(args, 1);
      if (isProblem(divisor)) return divisor;
      if (divisor === 0) return error("#DIV/0!");
      return numberResult(value - divisor * Math.floor(value / divisor));
    },
  ],
  [
    "POWER",
    (args) => {
      const arity = needs(args, 2, 2);
      if (arity !== null) return arity;
      const base = number(args, 0);
      if (isProblem(base)) return base;
      const exponent = number(args, 1);
      if (isProblem(exponent)) return exponent;
      return power(base, exponent);
    },
  ],
  ["DEGREES", numeric((value) => (value * 180) / Math.PI)],
  ["RADIANS", numeric((value) => (value * Math.PI) / 180)],
  ["SIN", numeric(Math.sin)],
  ["COS", numeric(Math.cos)],
  ["TAN", numeric(Math.tan)],
  ["ASIN", numeric((value) => (value < -1 || value > 1 ? error("#NUM!") : Math.asin(value)))],
  ["ACOS", numeric((value) => (value < -1 || value > 1 ? error("#NUM!") : Math.acos(value)))],
  ["ATAN", numeric(Math.atan)],
  ["ATAN2", (args) => library(args, 2, 2, (a) => ATAN2(a[0], a[1]))],
  ["CEILING", (args) => library(args, 2, 2, (a) => CEILING(a[0], a[1]))],
  ["FLOOR", (args) => library(args, 2, 2, (a) => FLOOR(a[0], a[1]))],
  ["FACT", (args) => library(args, 1, 1, (a) => FACT(a[0]))],
  ["COMBIN", (args) => library(args, 2, 2, (a) => COMBIN(a[0], a[1]))],
  ["PERMUT", (args) => library(args, 2, 2, (a) => PERMUT(a[0], a[1]))],
  ["GCD", (args) => overNumbers(args, (list) => divisors(list, "gcd"))],
  ["LCM", (args) => overNumbers(args, (list) => divisors(list, "lcm"))],
  [
    "SUMPRODUCT",
    (args) => {
      if (args.count < 1) return error("#VALUE!");
      const read = paired(
        args,
        Array.from({ length: args.count }, (_, index) => index),
      );
      if (read === null) return error("#VALUE!");
      if (isProblem(read)) return read;
      const lists = read.lists;
      const first = lists[0];
      if (first === undefined) return error("#VALUE!");
      let sum = 0;
      for (let position = 0; position < first.length; position += 1) {
        let product = 1;
        for (const cells of lists) {
          const cell = cells[position];
          if (cell === undefined) continue;
          if (isProblem(cell)) return cell;
          product *= typeof cell === "number" ? cell : 0;
        }
        sum += product;
      }
      return numberResult(sum);
    },
  ],
];

/** A formulajs function over the arguments read as numbers (`number`), each in turn. */
function library(
  args: Args,
  least: number,
  most: number,
  compute: (values: number[]) => unknown,
): Value {
  const arity = needs(args, least, most);
  if (arity !== null) return arity;
  const read: number[] = [];
  for (let index = 0; index < args.count; index += 1) {
    const value = number(args, index);
    if (isProblem(value)) return value;
    read.push(value);
  }
  return fromLibrary(compute(read));
}

/** `base` raised to `exponent`, as Excel's `^`: 0^0 and a negative base with a fractional exponent are `#NUM!`. */
export function power(base: number, exponent: number): Value {
  if (base === 0 && exponent === 0) return error("#NUM!");
  if (base === 0 && exponent < 0) return error("#DIV/0!");
  return numberResult(Math.pow(base, exponent));
}

/**
 * GCD or LCM of whole numbers, as Excel's: each truncated, a negative one `#NUM!`. Written as loops:
 * a list as long as a column is never spread into one call.
 */
function divisors(list: readonly number[], which: "gcd" | "lcm"): Value {
  let out = which === "gcd" ? 0 : 1;
  for (const value of list) {
    // Excel's GCD and LCM take whole numbers from 0 up to 2^53.
    if (value < 0 || value >= 2 ** 53) return error("#NUM!");
    const whole = Math.trunc(value);
    if (which === "gcd") {
      let a = out;
      let b = whole;
      while (b !== 0) [a, b] = [b, a % b];
      out = a;
    } else {
      if (whole === 0) return 0;
      let a = out;
      let b = whole;
      while (b !== 0) [a, b] = [b, a % b];
      out = (out / a) * whole;
    }
  }
  return numberResult(out);
}

/** The largest or smallest number, 0 where there are none; a loop, never a spread. */
function extreme(list: readonly number[], which: "max" | "min"): number {
  if (list.length === 0) return 0;
  let out = which === "max" ? -Infinity : Infinity;
  for (const value of list) out = which === "max" ? Math.max(out, value) : Math.min(out, value);
  return out;
}

/** Variance of a list: sample (n − 1) or population (n), `#DIV/0!` where too few numbers. */
function variance(list: readonly number[], sample: boolean): number | ErrorValue {
  const count = list.length;
  if (count < (sample ? 2 : 1)) return error("#DIV/0!");
  let sum = 0;
  for (const value of list) sum += value;
  const mean = sum / count;
  let squares = 0;
  for (const value of list) squares += (value - mean) ** 2;
  return squares / (sample ? count - 1 : count);
}

function rootOf(value: number | ErrorValue): number | ErrorValue {
  return typeof value === "number" ? Math.sqrt(value) : value;
}

/** The most frequent number, the first to reach that count; `#N/A` where none repeats, as Excel's. */
function modeOf(list: readonly number[]): Value {
  const counts = new Map<number, number>();
  let best: number | null = null;
  let most = 1;
  for (const value of list) {
    const count = (counts.get(value) ?? 0) + 1;
    counts.set(value, count);
    if (count > most) {
      most = count;
      best = value;
    }
  }
  // The first value in the list with the highest count, as Excel picks among ties.
  if (best === null) return error("#N/A");
  for (const value of list) if (counts.get(value) === most) return value;
  return best;
}

/** The k-th largest or smallest number; `#NUM!` for k outside 1 … the count. */
function kth(list: readonly number[], k: number, largest: boolean): Value {
  const place = Math.ceil(k);
  if (list.length === 0 || place < 1 || place > list.length) return error("#NUM!");
  const sorted = list.toSorted((a, b) => (largest ? b - a : a - b));
  return sorted[place - 1] ?? error("#NUM!");
}

/** A function of one list of numbers and one number (LARGE, SMALL, PERCENTILE, QUARTILE). */
function ofListAnd(compute: (list: number[], value: number) => unknown): Fn {
  return (args) => {
    const arity = needs(args, 2, 2);
    if (arity !== null) return arity;
    const list = numbers(args, 0, 1);
    if (isProblem(list)) return list;
    const value = number(args, 1);
    if (isProblem(value)) return value;
    if (list.length === 0) return error("#NUM!");
    return fromLibrary(compute(list, value));
  };
}

/** A function of two lists of numbers paired by position (CORREL, SLOPE, INTERCEPT). */
function ofPairs(compute: (ys: number[], xs: number[]) => unknown): Fn {
  return (args) => {
    const arity = needs(args, 2, 2);
    if (arity !== null) return arity;
    const read = paired(args, [0, 1]);
    if (read === null) return error("#N/A");
    if (isProblem(read)) return read;
    const [ys = [], xs = []] = read.lists;
    const pairedY: number[] = [];
    const pairedX: number[] = [];
    for (let position = 0; position < ys.length; position += 1) {
      const y = ys[position];
      const x = xs[position];
      if (isProblem(y)) return y;
      if (isProblem(x)) return x;
      if (typeof y === "number" && typeof x === "number") {
        pairedY.push(y);
        pairedX.push(x);
      }
    }
    if (pairedY.length < 2) return error("#DIV/0!");
    return fromLibrary(compute(pairedY, pairedX));
  };
}

const STATISTICS: [string, Fn][] = [
  [
    "AVERAGE",
    (args) =>
      overNumbers(args, (list) =>
        list.length === 0
          ? error("#DIV/0!")
          : numberResult(list.reduce((a, b) => a + b, 0) / list.length),
      ),
  ],
  ["MIN", (args) => overNumbers(args, (list) => extreme(list, "min"))],
  ["MAX", (args) => overNumbers(args, (list) => extreme(list, "max"))],
  [
    "MEDIAN",
    (args) =>
      overNumbers(args, (list) => {
        if (list.length === 0) return error("#NUM!");
        const sorted = list.toSorted((a, b) => a - b);
        const middle = Math.floor(sorted.length / 2);
        const upper = sorted[middle] ?? 0;
        return sorted.length % 2 === 1 ? upper : ((sorted[middle - 1] ?? 0) + upper) / 2;
      }),
  ],
  ["MODE", (args) => overNumbers(args, modeOf)],
  ["MODE.SNGL", (args) => overNumbers(args, modeOf)],
  ["STDEV", (args) => overNumbers(args, (list) => rootOf(variance(list, true)))],
  ["STDEV.S", (args) => overNumbers(args, (list) => rootOf(variance(list, true)))],
  ["STDEVP", (args) => overNumbers(args, (list) => rootOf(variance(list, false)))],
  ["STDEV.P", (args) => overNumbers(args, (list) => rootOf(variance(list, false)))],
  ["VAR", (args) => overNumbers(args, (list) => variance(list, true))],
  ["VAR.S", (args) => overNumbers(args, (list) => variance(list, true))],
  ["VARP", (args) => overNumbers(args, (list) => variance(list, false))],
  ["VAR.P", (args) => overNumbers(args, (list) => variance(list, false))],
  ["LARGE", ofListAnd((list, k) => kth(list, k, true))],
  ["SMALL", ofListAnd((list, k) => kth(list, k, false))],
  ["PERCENTILE", ofListAnd((list, k) => PERCENTILE.INC(list, k))],
  ["PERCENTILE.INC", ofListAnd((list, k) => PERCENTILE.INC(list, k))],
  ["QUARTILE", ofListAnd((list, k) => QUARTILE.INC(list, k))],
  ["QUARTILE.INC", ofListAnd((list, k) => QUARTILE.INC(list, k))],
  ["CORREL", ofPairs((ys, xs) => CORREL(ys, xs))],
  ["SLOPE", ofPairs((ys, xs) => SLOPE(ys, xs))],
  ["INTERCEPT", ofPairs((ys, xs) => INTERCEPT(ys, xs))],
  [
    "RANK",
    (args) => {
      const arity = needs(args, 2, 3);
      if (arity !== null) return arity;
      const value = number(args, 0);
      if (isProblem(value)) return value;
      const list = numbers(args, 1, 2);
      if (isProblem(list)) return list;
      const order = number(args, 2, 0);
      if (isProblem(order)) return order;
      // The count of numbers ranked above it, plus one; `#N/A` where it is not among them.
      if (!list.includes(value)) return error("#N/A");
      let above = 0;
      for (const other of list) if (order === 0 ? other > value : other < value) above += 1;
      return above + 1;
    },
  ],
  [
    "COUNT",
    (args) => {
      let count = 0;
      for (let index = 0; index < args.count; index += 1) {
        if (args.omitted(index)) continue;
        const { values, listed: inList } = valuesOf(args, index);
        for (const value of values) {
          if (isUnsupported(value)) return value;
          if (typeof value === "number") count += 1;
          else if (!inList && typeof value === "boolean") count += 1;
          else if (!inList && typeof value === "string" && textNumber(value) !== null) count += 1;
        }
      }
      return count;
    },
  ],
  [
    "COUNTA",
    (args) => {
      let count = 0;
      for (let index = 0; index < args.count; index += 1) {
        if (args.omitted(index)) continue;
        const { values, listed: inList } = valuesOf(args, index);
        for (const value of values) {
          if (isUnsupported(value)) return value;
          if (!inList || !isEmpty(value)) count += 1;
        }
      }
      return count;
    },
  ],
  [
    "COUNTBLANK",
    (args) => {
      const cells = listOf(args, 0);
      if (isProblem(cells)) return cells;
      const raw = args.raw(0);
      const unread = typeof raw === "object" && raw.kind === "range" ? args.beyond(raw) : 0;
      return (
        cells.filter((cell) => !isUnsupported(cell) && (isEmpty(cell) || cell === "")).length +
        unread
      );
    },
  ],
  [
    "COUNTIF",
    (args) => {
      const arity = needs(args, 2, 2);
      if (arity !== null) return arity;
      return counted(args);
    },
  ],
  [
    "COUNTIFS",
    (args) => {
      if (args.count < 2 || args.count % 2 !== 0) return error("#VALUE!");
      return counted(args);
    },
  ],
  [
    "SUMIF",
    (args) => {
      const arity = needs(args, 2, 3);
      if (arity !== null) return arity;
      const found = conditional(args, args.count === 3 ? 2 : null, 0);
      if (isProblem(found)) return found;
      return totalOf(found.met);
    },
  ],
  [
    "SUMIFS",
    (args) => {
      if (args.count < 3 || args.count % 2 === 0) return error("#VALUE!");
      const found = conditional(args, 0, 1);
      if (isProblem(found)) return found;
      return totalOf(found.met);
    },
  ],
  [
    "AVERAGEIF",
    (args) => {
      const arity = needs(args, 2, 3);
      if (arity !== null) return arity;
      const found = conditional(args, args.count === 3 ? 2 : null, 0);
      if (isProblem(found)) return found;
      return averageOf(found.met);
    },
  ],
  [
    "AVERAGEIFS",
    (args) => {
      if (args.count < 3 || args.count % 2 === 0) return error("#VALUE!");
      const found = conditional(args, 0, 1);
      if (isProblem(found)) return found;
      return averageOf(found.met);
    },
  ],
  [
    "MAXIFS",
    (args) => {
      if (args.count < 3 || args.count % 2 === 0) return error("#VALUE!");
      const found = conditional(args, 0, 1);
      if (isProblem(found)) return found;
      const list = found.met.filter((value): value is number => typeof value === "number");
      return extreme(list, "max");
    },
  ],
  [
    "MINIFS",
    (args) => {
      if (args.count < 3 || args.count % 2 === 0) return error("#VALUE!");
      const found = conditional(args, 0, 1);
      if (isProblem(found)) return found;
      const list = found.met.filter((value): value is number => typeof value === "number");
      return extreme(list, "min");
    },
  ],
];

/** The numbers among values met, summed; an error among them is the result. */
function totalOf(met: Scalar[]): Value {
  const sum = sumOf(met);
  return typeof sum === "number" ? numberResult(sum) : sum;
}

function averageOf(met: Scalar[]): Value {
  const list = met.filter((value): value is number => typeof value === "number");
  const problem = met.find(isError);
  if (problem !== undefined) return problem;
  return list.length === 0
    ? error("#DIV/0!")
    : numberResult(list.reduce((a, b) => a + b, 0) / list.length);
}

/** A logical test of the arguments' values (AND, OR, XOR): text in references is skipped. */
function logical(combine: (values: boolean[]) => boolean): Fn {
  return (args) => {
    const read: boolean[] = [];
    for (let index = 0; index < args.count; index += 1) {
      if (args.omitted(index)) continue;
      const { values, listed: inList } = valuesOf(args, index);
      for (const value of values) {
        if (isProblem(value)) return value;
        if (isEmpty(value) || (inList && typeof value === "string")) continue;
        const truth = toBoolean(value);
        if (isError(truth)) return truth;
        read.push(truth);
      }
    }
    return read.length === 0 ? error("#VALUE!") : combine(read);
  };
}

/** What a lazy argument gives when the function returns it: an empty cell reads as 0. */
function given(args: Args, index: number): Value {
  if (args.omitted(index)) return 0;
  const value = args.scalar(index);
  return isEmpty(value) ? 0 : value;
}

const LOGIC: [string, Fn][] = [
  [
    "IF",
    (args) => {
      const arity = needs(args, 1, 3);
      if (arity !== null) return arity;
      const condition = args.scalar(0);
      if (isProblem(condition)) return condition;
      const truth = toBoolean(condition);
      if (isError(truth)) return truth;
      if (truth) return args.count < 2 ? true : given(args, 1);
      return args.count < 3 ? false : given(args, 2);
    },
  ],
  [
    "IFS",
    (args) => {
      if (args.count < 2 || args.count % 2 !== 0) return error("#VALUE!");
      for (let index = 0; index < args.count; index += 2) {
        const condition = args.scalar(index);
        if (isProblem(condition)) return condition;
        const truth = toBoolean(condition);
        if (isError(truth)) return truth;
        if (truth) return given(args, index + 1);
      }
      return error("#N/A");
    },
  ],
  ["AND", logical((list) => list.every(Boolean))],
  ["OR", logical((list) => list.some(Boolean))],
  ["XOR", logical((list) => list.filter(Boolean).length % 2 === 1)],
  [
    "NOT",
    (args) => {
      const arity = needs(args, 1, 1);
      if (arity !== null) return arity;
      const value = bool(args, 0, false);
      return isProblem(value) ? value : !value;
    },
  ],
  ["TRUE", (args) => needs(args, 0, 0) ?? true],
  ["FALSE", (args) => needs(args, 0, 0) ?? false],
  [
    "IFERROR",
    (args) => {
      const arity = needs(args, 2, 2);
      if (arity !== null) return arity;
      const value = args.scalar(0);
      if (isUnsupported(value)) return value;
      return isError(value) ? given(args, 1) : isEmpty(value) ? 0 : value;
    },
  ],
  [
    "IFNA",
    (args) => {
      const arity = needs(args, 2, 2);
      if (arity !== null) return arity;
      const value = args.scalar(0);
      if (isUnsupported(value)) return value;
      return isError(value) && value.code === "#N/A" ? given(args, 1) : isEmpty(value) ? 0 : value;
    },
  ],
  [
    "CHOOSE",
    (args) => {
      if (args.count < 2) return error("#VALUE!");
      const index = number(args, 0);
      if (isProblem(index)) return index;
      const which = Math.trunc(index);
      if (which < 1 || which >= args.count) return error("#VALUE!");
      return given(args, which);
    },
  ],
  ["NA", (args) => needs(args, 0, 0) ?? error("#N/A")],
];

/** An information function of one value (ISNUMBER and the rest); never an error itself. */
function information(test: (value: Scalar) => boolean): Fn {
  return (args) => {
    const arity = needs(args, 1, 1);
    if (arity !== null) return arity;
    const value = args.scalar(0);
    if (isUnsupported(value)) return value;
    return test(value);
  };
}

const INFORMATION: [string, Fn][] = [
  ["ISERROR", information(isError)],
  ["ISERR", information((value) => isError(value) && value.code !== "#N/A")],
  ["ISNA", information((value) => isError(value) && value.code === "#N/A")],
  ["ISNUMBER", information((value) => typeof value === "number")],
  ["ISTEXT", information((value) => typeof value === "string")],
  ["ISNONTEXT", information((value) => typeof value !== "string")],
  ["ISLOGICAL", information((value) => typeof value === "boolean")],
  ["ISBLANK", information(isEmpty)],
  ["ISEVEN", parity(0)],
  ["ISODD", parity(1)],
];

/** ISEVEN (0) and ISODD (1): whether a number's whole part is even or odd; text is `#VALUE!`. */
function parity(remainder: number): Fn {
  return (args) => {
    const arity = needs(args, 1, 1);
    if (arity !== null) return arity;
    const value = number(args, 0);
    if (isProblem(value)) return value;
    return Math.trunc(Math.abs(value)) % 2 === remainder;
  };
}

/** A text function: its arguments read as text, its result held to a cell's length. */
function textual(least: number, most: number, compute: (args: Args) => Value): Fn {
  return (args) => needs(args, least, most) ?? compute(args);
}

const TEXT: [string, Fn][] = [
  [
    "CONCAT",
    (args) => {
      let out = "";
      for (let index = 0; index < args.count; index += 1) {
        if (args.omitted(index)) continue;
        for (const value of valuesOf(args, index).values) {
          if (isProblem(value)) return value;
          const piece = toText(value);
          if (isError(piece)) return piece;
          out += piece;
          if (out.length > LONGEST_TEXT) return error("#VALUE!");
        }
      }
      return out;
    },
  ],
  [
    "CONCATENATE",
    (args) => {
      let out = "";
      for (let index = 0; index < args.count; index += 1) {
        const piece = text(args, index);
        if (isProblem(piece)) return piece;
        out += piece;
        if (out.length > LONGEST_TEXT) return error("#VALUE!");
      }
      return out;
    },
  ],
  [
    "TEXTJOIN",
    (args) => {
      if (args.count < 3) return error("#VALUE!");
      const delimiter = text(args, 0);
      if (isProblem(delimiter)) return delimiter;
      const skipEmpty = bool(args, 1, true);
      if (isProblem(skipEmpty)) return skipEmpty;
      const pieces: string[] = [];
      // The length is counted as it grows, so text past a cell's limit is refused before it is built.
      let length = 0;
      for (let index = 2; index < args.count; index += 1) {
        for (const value of valuesOf(args, index).values) {
          if (isProblem(value)) return value;
          const piece = toText(value);
          if (isError(piece)) return piece;
          if (skipEmpty && piece === "") continue;
          length += piece.length + (pieces.length > 0 ? delimiter.length : 0);
          if (length > LONGEST_TEXT) return error("#VALUE!");
          pieces.push(piece);
        }
      }
      return pieces.join(delimiter);
    },
  ],
  [
    "LEN",
    textual(1, 1, (args) => {
      const value = text(args, 0);
      return isProblem(value) ? value : value.length;
    }),
  ],
  [
    "UPPER",
    textual(1, 1, (args) => {
      const value = text(args, 0);
      return isProblem(value) ? value : value.toUpperCase();
    }),
  ],
  [
    "LOWER",
    textual(1, 1, (args) => {
      const value = text(args, 0);
      return isProblem(value) ? value : value.toLowerCase();
    }),
  ],
  [
    "PROPER",
    textual(1, 1, (args) => {
      const value = text(args, 0);
      return isProblem(value) ? value : fromLibrary(PROPER(value));
    }),
  ],
  [
    "TRIM",
    textual(1, 1, (args) => {
      const value = text(args, 0);
      // Excel's TRIM removes spaces (U+0020) only: other white space is kept.
      return isProblem(value) ? value : value.replace(/ +/g, " ").replace(/^ | $/g, "");
    }),
  ],
  [
    "LEFT",
    textual(1, 2, (args) => {
      const value = text(args, 0);
      if (isProblem(value)) return value;
      const count = number(args, 1, 1);
      if (isProblem(count)) return count;
      return count < 0 ? error("#VALUE!") : value.slice(0, Math.trunc(count));
    }),
  ],
  [
    "RIGHT",
    textual(1, 2, (args) => {
      const value = text(args, 0);
      if (isProblem(value)) return value;
      const count = number(args, 1, 1);
      if (isProblem(count)) return count;
      if (count < 0) return error("#VALUE!");
      const whole = Math.trunc(count);
      return whole === 0 ? "" : value.slice(-whole);
    }),
  ],
  [
    "MID",
    textual(3, 3, (args) => {
      const value = text(args, 0);
      if (isProblem(value)) return value;
      const start = number(args, 1);
      if (isProblem(start)) return start;
      const count = number(args, 2);
      if (isProblem(count)) return count;
      if (start < 1 || count < 0) return error("#VALUE!");
      const from = Math.trunc(start) - 1;
      return value.slice(from, from + Math.trunc(count));
    }),
  ],
  [
    "REPT",
    textual(2, 2, (args) => {
      const value = text(args, 0);
      if (isProblem(value)) return value;
      const times = number(args, 1);
      if (isProblem(times)) return times;
      const whole = Math.trunc(times);
      if (whole < 0) return error("#VALUE!");
      // Bounded before it is built: a result past a cell's length is an error, never an allocation.
      if (value.length * whole > LONGEST_TEXT) return error("#VALUE!");
      return value.repeat(whole);
    }),
  ],
  [
    "SUBSTITUTE",
    textual(3, 4, (args) => {
      const value = text(args, 0);
      if (isProblem(value)) return value;
      const old = text(args, 1);
      if (isProblem(old)) return old;
      const replacement = text(args, 2);
      if (isProblem(replacement)) return replacement;
      if (old === "") return value;
      if (args.count < 4) {
        // The result's length is known before it is built: refused there if past a cell's limit.
        const parts = value.split(old);
        const length = value.length + (parts.length - 1) * (replacement.length - old.length);
        return length > LONGEST_TEXT ? error("#VALUE!") : parts.join(replacement);
      }
      const instance = number(args, 3);
      if (isProblem(instance)) return instance;
      if (instance < 1) return error("#VALUE!");
      let seen = 0;
      let from = 0;
      for (;;) {
        const found = value.indexOf(old, from);
        if (found < 0) return value;
        seen += 1;
        if (seen === Math.trunc(instance)) {
          return textResult(value.slice(0, found) + replacement + value.slice(found + old.length));
        }
        from = found + old.length;
      }
    }),
  ],
  [
    "REPLACE",
    textual(4, 4, (args) => {
      const value = text(args, 0);
      if (isProblem(value)) return value;
      const start = number(args, 1);
      if (isProblem(start)) return start;
      const count = number(args, 2);
      if (isProblem(count)) return count;
      const replacement = text(args, 3);
      if (isProblem(replacement)) return replacement;
      if (start < 1 || count < 0) return error("#VALUE!");
      const from = Math.trunc(start) - 1;
      return textResult(value.slice(0, from) + replacement + value.slice(from + Math.trunc(count)));
    }),
  ],
  ["FIND", textual(2, 3, (args) => finding(args, true))],
  ["SEARCH", textual(2, 3, (args) => finding(args, false))],
  [
    "EXACT",
    textual(2, 2, (args) => {
      const a = text(args, 0);
      if (isProblem(a)) return a;
      const b = text(args, 1);
      return isProblem(b) ? b : a === b;
    }),
  ],
  [
    "VALUE",
    textual(1, 1, (args) => {
      const value = args.scalar(0);
      if (isProblem(value)) return value;
      if (typeof value === "number") return value;
      if (isEmpty(value)) return 0;
      if (typeof value === "boolean") return error("#VALUE!");
      return textNumber(value) ?? error("#VALUE!");
    }),
  ],
  [
    "T",
    textual(1, 1, (args) => {
      const value = args.scalar(0);
      if (isProblem(value)) return value;
      return typeof value === "string" ? value : "";
    }),
  ],
  [
    "N",
    textual(1, 1, (args) => {
      const value = args.scalar(0);
      if (isProblem(value)) return value;
      return typeof value === "number" ? value : typeof value === "boolean" ? Number(value) : 0;
    }),
  ],
];

/** FIND (case kept) and SEARCH (case ignored): where `find` first is in `within`, from 1. */
function finding(args: Args, caseKept: boolean): Value {
  const find = text(args, 0);
  if (isProblem(find)) return find;
  const within = text(args, 1);
  if (isProblem(within)) return within;
  const start = number(args, 2, 1);
  if (isProblem(start)) return start;
  if (start < 1 || start > within.length + 1) return error("#VALUE!");
  if (caseKept) {
    const found = within.indexOf(find, Math.trunc(start) - 1);
    return found < 0 ? error("#VALUE!") : found + 1;
  }
  // SEARCH reads `*`, `?` and `~` as wildcards; an empty `find` is found where the search starts.
  if (find.length > LONGEST_CRITERION) return error("#VALUE!");
  const found = globMatch(piecesOf(find), within, false, Math.trunc(start) - 1);
  return found === null ? error("#VALUE!") : found + 1;
}

const LOOKUP: [string, Fn][] = [
  ["VLOOKUP", (args) => lookup(args, true)],
  ["HLOOKUP", (args) => lookup(args, false)],
  [
    "MATCH",
    (args) => {
      const arity = needs(args, 2, 3);
      if (arity !== null) return arity;
      const wanted = args.scalar(0);
      if (isProblem(wanted)) return wanted;
      if (typeof wanted === "string" && wanted.length > LONGEST_CRITERION) {
        return error("#VALUE!");
      }
      const cells = listOf(args, 1);
      if (isProblem(cells)) return cells;
      const raw = args.raw(1);
      if (typeof raw === "object" && raw.kind === "range") {
        const size = args.size(raw);
        if (size.rows > 1 && size.columns > 1) return error("#N/A");
      }
      const type = number(args, 2, 1);
      if (isProblem(type)) return type;
      const position =
        type === 0 ? cells.findIndex(exactly(wanted)) : approximate(cells, wanted, type < 0);
      return position < 0 ? error("#N/A") : position + 1;
    },
  ],
  [
    "INDEX",
    (args) => {
      const arity = needs(args, 2, 3);
      if (arity !== null) return arity;
      const table = args.raw(0);
      if (isProblem(table)) return table;
      const row = number(args, 1);
      if (isProblem(row)) return row;
      const column = number(args, 2, Number.NaN);
      if (isProblem(column)) return column;
      const rows =
        typeof table === "object" && table.kind === "range"
          ? table.bottom - table.top + 1
          : typeof table === "object" && table.kind === "array"
            ? table.rows.length
            : 1;
      const columns =
        typeof table === "object" && table.kind === "range"
          ? table.right - table.left + 1
          : typeof table === "object" && table.kind === "array"
            ? (table.rows[0]?.length ?? 0)
            : 1;
      // One index into a single row or column picks along it, as Excel reads INDEX(A1:A9, 3).
      let r = Math.trunc(row);
      let c = Number.isNaN(column) ? 1 : Math.trunc(column);
      if (Number.isNaN(column) && rows === 1 && columns > 1) {
        c = r;
        r = 1;
      }
      // A whole row or column (index 0) is an array this app does not spill.
      if (r === 0 || c === 0) return UNSUPPORTED;
      if (r < 1 || c < 1) return error("#VALUE!");
      if (r > rows || c > columns) return error("#REF!");
      if (typeof table === "object" && table.kind === "range") {
        const value = args.at(table, r - 1, c - 1);
        return isEmpty(value) ? 0 : value;
      }
      if (typeof table === "object" && table.kind === "array") {
        return table.rows[r - 1]?.[c - 1] ?? error("#REF!");
      }
      return isEmpty(table) ? 0 : table;
    },
  ],
  [
    "ROWS",
    (args) => {
      const table = args.raw(0);
      if (typeof table === "object" && table.kind === "range") return table.bottom - table.top + 1;
      if (typeof table === "object" && table.kind === "array") return table.rows.length;
      return isProblem(table) ? table : 1;
    },
  ],
  [
    "COLUMNS",
    (args) => {
      const table = args.raw(0);
      if (typeof table === "object" && table.kind === "range") return table.right - table.left + 1;
      if (typeof table === "object" && table.kind === "array") return table.rows[0]?.length ?? 0;
      return isProblem(table) ? table : 1;
    },
  ],
];

const DATES: [string, Fn][] = [
  ["TODAY", (args) => needs(args, 0, 0) ?? args.today()],
  [
    "DATE",
    (args) => {
      const arity = needs(args, 3, 3);
      if (arity !== null) return arity;
      const parts: number[] = [];
      for (let index = 0; index < 3; index += 1) {
        const value = number(args, index);
        if (isProblem(value)) return value;
        parts.push(Math.trunc(value));
      }
      let [year = 0] = parts;
      const [, month = 1, day = 1] = parts;
      if (year < 0 || year > 9999) return error("#NUM!");
      if (year < 1900) year += 1900;
      const serial = serialOf(year, month, day);
      // Excel's dates run from 0 (its 0 January 1900) to 31 December 9999.
      return serial < 0 || serial > LAST_SERIAL ? error("#NUM!") : serial;
    },
  ],
  ["YEAR", datePart("year")],
  ["MONTH", datePart("month")],
  ["DAY", datePart("day")],
  [
    "WEEKDAY",
    (args) => {
      const arity = needs(args, 1, 2);
      if (arity !== null) return arity;
      const serial = number(args, 0);
      if (isProblem(serial)) return serial;
      const type = number(args, 1, 1);
      if (isProblem(type)) return type;
      if (serial < 0) return error("#NUM!");
      // Serial 1 (1 January 1900) is a Sunday in Excel's count.
      const sunday = (((Math.floor(serial) - 1) % 7) + 7) % 7;
      if (type === 1) return sunday + 1;
      if (type === 2) return ((sunday + 6) % 7) + 1;
      if (type === 3) return (sunday + 6) % 7;
      // 11 to 17: the week starts on Monday (11) through Sunday (17), counted from 1.
      if (Number.isInteger(type) && type >= 11 && type <= 17) {
        return ((((sunday + 6) % 7) - (type - 11) + 7) % 7) + 1;
      }
      return error("#NUM!");
    },
  ],
  [
    "DAYS",
    (args) => {
      const arity = needs(args, 2, 2);
      if (arity !== null) return arity;
      const end = number(args, 0);
      if (isProblem(end)) return end;
      const start = number(args, 1);
      if (isProblem(start)) return start;
      return Math.trunc(end) - Math.trunc(start);
    },
  ],
];

/** Every function this app calculates, by its name in capitals. */
export const FUNCTIONS: ReadonlyMap<string, Fn> = new Map([
  ...MATH,
  ...STATISTICS,
  ...LOGIC,
  ...INFORMATION,
  ...TEXT,
  ...LOOKUP,
  ...DATES,
]);

/** The functions whose result is a date, shown as one (W33). */
export const DATE_FUNCTIONS: ReadonlySet<string> = new Set(["TODAY", "DATE"]);

/** The functions whose result changes with the day, recalculated on every change (W32). */
export const VOLATILE: ReadonlySet<string> = new Set(["TODAY"]);
