import {
  ATAN2,
  CEILING,
  COMBIN,
  CORREL,
  FACT,
  FLOOR,
  GCD,
  INTERCEPT,
  LARGE,
  LCM,
  MEDIAN,
  MODE,
  PERCENTILE,
  PERMUT,
  PROPER,
  QUARTILE,
  RANK,
  SLOPE,
  SMALL,
  STDEV,
  VAR,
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
  numberResult,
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
  /** The cell at a 0-based position inside a range (not clamped). */
  at(range: RangeValue, row: number, column: number): Scalar | UnsupportedValue;
  /** Today's date as a serial number, in the student's own day. */
  today(): number;
}

type Fn = (args: Args) => Value;

type Problem = ErrorValue | UnsupportedValue;

function isProblem(value: unknown): value is Problem {
  return (
    typeof value === "object" &&
    value !== null &&
    "kind" in value &&
    (value.kind === "error" || value.kind === "unsupported")
  );
}

/** A formulajs result as a value: its `Error` is the error it names, a number is held to Excel's range. */
function fromLibrary(result: unknown): Value {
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
  const sign = value < 0 ? -1 : 1;
  const magnitude = Math.abs(value);
  const shifted = Number(`${magnitude}e${places}`);
  const rounded =
    mode === "half"
      ? Math.round(Number(shifted.toPrecision(15)))
      : mode === "up"
        ? Math.ceil(Number(shifted.toPrecision(15)))
        : Math.floor(Number(shifted.toPrecision(15)));
  return sign * Number(`${rounded}e${-places}`);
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

/** Text with `*`, `?` and `~` as Excel's wildcards, as a pattern matched whole, regardless of case. */
function wildcard(pattern: string): RegExp {
  let source = "";
  for (let index = 0; index < pattern.length; index += 1) {
    const character = pattern.charAt(index);
    if (character === "~" && index + 1 < pattern.length) {
      index += 1;
      source += pattern.charAt(index).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    } else if (character === "*") source += "[\\s\\S]*";
    else if (character === "?") source += "[\\s\\S]";
    else source += character.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${source}$`, "iu");
}

/** A criterion (`">4"`, `"<>a"`, `"b*"`, 4, TRUE) as a test of one cell's value, as COUNTIF reads it. */
function criterion(value: Scalar): (cell: Scalar) => boolean {
  if (typeof value === "number" || typeof value === "boolean") {
    return (cell) => !isEmpty(cell) && !isError(cell) && compare(cell, value) === 0;
  }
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
      const matches = typeof cell === "string" && pattern.test(cell);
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

/**
 * The cells of the ranges in `pairs` (range, criterion …) that meet every criterion, by position; and
 * the values at those positions of `target` (or of the first range).
 */
function conditional(args: Args, target: number | null, pairsFrom: number): Scalar[] | Problem {
  const ranges: (Scalar | UnsupportedValue)[][] = [];
  const tests: ((cell: Scalar) => boolean)[] = [];
  for (let index = pairsFrom; index + 1 < args.count; index += 2) {
    const cells = listOf(args, index);
    if (isProblem(cells)) return cells;
    const wanted = args.scalar(index + 1);
    if (isProblem(wanted)) return wanted;
    ranges.push(cells);
    tests.push(criterion(wanted));
  }
  const first = ranges[0];
  if (first === undefined) return error("#VALUE!");
  if (ranges.some((cells) => cells.length !== first.length)) return error("#VALUE!");
  let source = first;
  if (target !== null) {
    const cells = listOf(args, target);
    if (isProblem(cells)) return cells;
    source = cells;
  }
  const out: Scalar[] = [];
  for (let position = 0; position < first.length; position += 1) {
    const ok = ranges.every((cells, which) => {
      const cell = cells[position];
      return cell !== undefined && !isUnsupported(cell) && (tests[which]?.(cell) ?? false);
    });
    if (!ok) continue;
    const value = source[position] ?? EMPTY;
    if (isUnsupported(value)) return value;
    out.push(value);
  }
  return out;
}

/**
 * How many cells COUNTIF and COUNTIFS count: those read that meet every criterion, and, when every
 * criterion accepts an empty cell, the cells of a whole-column (or whole-row) range past what the sheet
 * uses, which are empty and never read.
 */
function counted(args: Args): number | Problem {
  const met = conditional(args, null, 0);
  if (isProblem(met)) return met;
  const first = args.raw(0);
  if (typeof first !== "object" || first.kind !== "range") return met.length;
  for (let index = 1; index < args.count; index += 2) {
    const wanted = args.scalar(index);
    if (isProblem(wanted) || !criterion(wanted)(EMPTY)) return met.length;
  }
  return met.length + args.beyond(first);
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
    return (cell) => typeof cell === "string" && pattern.test(cell);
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
export function serialOf(year: number, month: number, day: number): number {
  const time = Date.UTC(year, month - 1, day);
  const serial = Math.round((time - EPOCH) / DAY);
  // Before 1 March 1900 Excel's serials are one lower than the days since its epoch.
  return serial < 61 ? serial - 1 : serial;
}

/** A serial number's date, or null outside Excel's dates (before 1900, after 9999). */
export function dateOf(serial: number): { year: number; month: number; day: number } | null {
  const whole = Math.floor(serial);
  if (whole < 1 || whole > 2_958_465) return null;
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
  ["GCD", (args) => overNumbers(args, (list) => fromLibrary(GCD(...list)))],
  ["LCM", (args) => overNumbers(args, (list) => fromLibrary(LCM(...list)))],
  [
    "SUMPRODUCT",
    (args) => {
      const lists: (Scalar | UnsupportedValue)[][] = [];
      for (let index = 0; index < args.count; index += 1) {
        const cells = listOf(args, index);
        if (isProblem(cells)) return cells;
        lists.push(cells);
      }
      const first = lists[0];
      if (first === undefined || lists.some((cells) => cells.length !== first.length)) {
        return error("#VALUE!");
      }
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

/** A statistic of the arguments' numbers through formulajs, `#DIV/0!` where there are none. */
function statistic(compute: (list: number[]) => unknown, least = 1): Fn {
  return (args) =>
    overNumbers(args, (list) =>
      list.length < least ? error("#DIV/0!") : fromLibrary(compute(list)),
    );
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
    const ys = listOf(args, 0);
    if (isProblem(ys)) return ys;
    const xs = listOf(args, 1);
    if (isProblem(xs)) return xs;
    if (ys.length !== xs.length) return error("#N/A");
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
  ["MIN", (args) => overNumbers(args, (list) => (list.length === 0 ? 0 : Math.min(...list)))],
  ["MAX", (args) => overNumbers(args, (list) => (list.length === 0 ? 0 : Math.max(...list)))],
  ["MEDIAN", statistic((list) => MEDIAN(...list))],
  ["MODE", statistic((list) => MODE.SNGL(...list))],
  ["MODE.SNGL", statistic((list) => MODE.SNGL(...list))],
  ["STDEV", statistic((list) => STDEV.S(...list), 2)],
  ["STDEV.S", statistic((list) => STDEV.S(...list), 2)],
  ["STDEVP", statistic((list) => STDEV.P(...list))],
  ["STDEV.P", statistic((list) => STDEV.P(...list))],
  ["VAR", statistic((list) => VAR.S(...list), 2)],
  ["VAR.S", statistic((list) => VAR.S(...list), 2)],
  ["VARP", statistic((list) => VAR.P(...list))],
  ["VAR.P", statistic((list) => VAR.P(...list))],
  ["LARGE", ofListAnd((list, k) => LARGE(list, k))],
  ["SMALL", ofListAnd((list, k) => SMALL(list, k))],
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
      return fromLibrary(RANK.EQ(value, list, order !== 0));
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
      const met = conditional(args, args.count === 3 ? 2 : null, 0);
      return isProblem(met) ? met : totalOf(met);
    },
  ],
  [
    "SUMIFS",
    (args) => {
      if (args.count < 3 || args.count % 2 === 0) return error("#VALUE!");
      const met = conditional(args, 0, 1);
      return isProblem(met) ? met : totalOf(met);
    },
  ],
  [
    "AVERAGEIF",
    (args) => {
      const arity = needs(args, 2, 3);
      if (arity !== null) return arity;
      const met = conditional(args, args.count === 3 ? 2 : null, 0);
      return isProblem(met) ? met : averageOf(met);
    },
  ],
  [
    "AVERAGEIFS",
    (args) => {
      if (args.count < 3 || args.count % 2 === 0) return error("#VALUE!");
      const met = conditional(args, 0, 1);
      return isProblem(met) ? met : averageOf(met);
    },
  ],
  [
    "MAXIFS",
    (args) => {
      if (args.count < 3 || args.count % 2 === 0) return error("#VALUE!");
      const met = conditional(args, 0, 1);
      if (isProblem(met)) return met;
      const list = met.filter((value): value is number => typeof value === "number");
      return list.length === 0 ? 0 : Math.max(...list);
    },
  ],
  [
    "MINIFS",
    (args) => {
      if (args.count < 3 || args.count % 2 === 0) return error("#VALUE!");
      const met = conditional(args, 0, 1);
      if (isProblem(met)) return met;
      const list = met.filter((value): value is number => typeof value === "number");
      return list.length === 0 ? 0 : Math.min(...list);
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
          if (out.length > 32_767) return error("#VALUE!");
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
        if (out.length > 32_767) return error("#VALUE!");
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
      for (let index = 2; index < args.count; index += 1) {
        for (const value of valuesOf(args, index).values) {
          if (isProblem(value)) return value;
          const piece = toText(value);
          if (isError(piece)) return piece;
          if (skipEmpty && piece === "") continue;
          pieces.push(piece);
        }
      }
      return textResult(pieces.join(delimiter));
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
      return isProblem(value) ? value : value.replace(/ +/g, " ").trim();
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
      if (value.length * whole > 32_767) return error("#VALUE!");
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
      if (args.count < 4) return textResult(value.split(old).join(replacement));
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
  const haystack = caseKept ? within : within.toLowerCase();
  const needle = caseKept ? find : find.toLowerCase();
  const found = haystack.indexOf(needle, Math.trunc(start) - 1);
  return found < 0 ? error("#VALUE!") : found + 1;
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
      return serial < 0 ? error("#NUM!") : serial;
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
