/**
 * A formula's values and how they turn into one another, as Excel does (31-writer-architecture.md
 * §17.11): numbers, text, booleans, empty cells and errors; how each becomes a number, text or boolean
 * where an operator needs one; how two values compare; and how a number reads as text (15 significant
 * digits, as Excel keeps them). Pure functions, no dependency.
 */

/** The error values a formula can give, each with the code Excel shows. `#CIRC!` is ours (W29). */
export type ErrorCode =
  "#DIV/0!" | "#VALUE!" | "#REF!" | "#NAME?" | "#N/A" | "#NUM!" | "#NULL!" | "#CIRC!";

export interface ErrorValue {
  kind: "error";
  code: ErrorCode;
}

/** A cell with nothing in it. */
export interface EmptyValue {
  kind: "empty";
}

/** A rectangle of cells on one sheet, read as each function needs it (`engine.ts`). */
export interface RangeValue {
  kind: "range";
  sheet: number;
  top: number;
  left: number;
  bottom: number;
  right: number;
}

/** An array constant (`{1,2;3,4}`), rows of plain values. */
export interface ArrayValue {
  kind: "array";
  rows: Scalar[][];
}

/**
 * Something this app does not calculate (a function it does not implement, a construct it does not
 * read). Never shown as a result: the cell keeps its formula as written, and the spreadsheet application
 * the file is opened in calculates it (W30).
 */
export interface UnsupportedValue {
  kind: "unsupported";
}

export type Scalar = number | string | boolean | ErrorValue | EmptyValue;
export type Value = Scalar | RangeValue | ArrayValue | UnsupportedValue;

export const EMPTY: EmptyValue = { kind: "empty" };
export const UNSUPPORTED: UnsupportedValue = { kind: "unsupported" };

const ERRORS: Readonly<Record<ErrorCode, ErrorValue>> = {
  "#DIV/0!": { kind: "error", code: "#DIV/0!" },
  "#VALUE!": { kind: "error", code: "#VALUE!" },
  "#REF!": { kind: "error", code: "#REF!" },
  "#NAME?": { kind: "error", code: "#NAME?" },
  "#N/A": { kind: "error", code: "#N/A" },
  "#NUM!": { kind: "error", code: "#NUM!" },
  "#NULL!": { kind: "error", code: "#NULL!" },
  "#CIRC!": { kind: "error", code: "#CIRC!" },
};

export function error(code: ErrorCode): ErrorValue {
  return ERRORS[code];
}

/** The error codes a formula may write as literals (`#N/A`), Excel's own seven. */
export const LITERAL_ERRORS: ReadonlyMap<string, ErrorCode> = new Map([
  ["#DIV/0!", "#DIV/0!"],
  ["#VALUE!", "#VALUE!"],
  ["#REF!", "#REF!"],
  ["#NAME?", "#NAME?"],
  ["#N/A", "#N/A"],
  ["#NUM!", "#NUM!"],
  ["#NULL!", "#NULL!"],
]);

export function isError(value: Value): value is ErrorValue {
  return typeof value === "object" && value.kind === "error";
}

export function isEmpty(value: Value): value is EmptyValue {
  return typeof value === "object" && value.kind === "empty";
}

export function isUnsupported(value: Value): value is UnsupportedValue {
  return typeof value === "object" && value.kind === "unsupported";
}

/** Excel's largest number; past it a result is `#NUM!`. */
const LARGEST = 1.7976931348623157e308;

/** A computed number as Excel keeps it: not a number or past the largest is `#NUM!`. */
export function numberResult(value: number): number | ErrorValue {
  if (!Number.isFinite(value) || Math.abs(value) > LARGEST) return error("#NUM!");
  // Excel has no negative zero.
  return Object.is(value, -0) ? 0 : value;
}

/** A number rounded to the 15 significant digits Excel keeps. */
export function fifteen(value: number): number {
  if (value === 0 || !Number.isFinite(value)) return value;
  return Number(value.toPrecision(15));
}

/** A number as text, as Excel writes it when text is needed (`&`, text functions): 15 significant digits. */
export function numberText(value: number): string {
  const rounded = fifteen(value);
  const text = String(rounded);
  // JavaScript writes large and small numbers as `1e+21`; Excel as `1E+21`.
  return text.includes("e") ? text.toUpperCase() : text;
}

const NUMERIC_TEXT = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?%?$/;

/** Text read as a number, as Excel reads it in arithmetic (`"5"`, `" 1e3 "`, `"50%"`), or null. */
export function textNumber(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "" || !NUMERIC_TEXT.test(trimmed)) return null;
  const percent = trimmed.endsWith("%");
  const number = Number(percent ? trimmed.slice(0, -1) : trimmed);
  if (!Number.isFinite(number)) return null;
  return percent ? number / 100 : number;
}

/** A value as a number for arithmetic: empty is 0, booleans 1 and 0, numeric text its number. */
export function toNumber(value: Scalar): number | ErrorValue {
  if (typeof value === "number") return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "string") return textNumber(value) ?? error("#VALUE!");
  if (value.kind === "empty") return 0;
  return value;
}

/** A value as text: numbers in Excel's 15 digits, booleans `TRUE`/`FALSE`, empty nothing. */
export function toText(value: Scalar): string | ErrorValue {
  if (typeof value === "string") return value;
  if (typeof value === "number") return numberText(value);
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (value.kind === "empty") return "";
  return value;
}

/** A value as a boolean: numbers are true unless 0, `"TRUE"`/`"FALSE"` text is read, other text is `#VALUE!`. */
export function toBoolean(value: Scalar): boolean | ErrorValue {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const upper = value.toUpperCase();
    if (upper === "TRUE") return true;
    if (upper === "FALSE") return false;
    return error("#VALUE!");
  }
  if (value.kind === "empty") return false;
  return value;
}

/** Excel's order of kinds when two differ: numbers, then text, then booleans. */
function rank(value: number | string | boolean): number {
  return typeof value === "number" ? 0 : typeof value === "string" ? 1 : 2;
}

/**
 * How two values compare, as Excel's `=`, `<` and the rest do: an empty cell is 0 against a number, ""
 * against text and FALSE against a boolean; numbers compare at 15 significant digits (so 0.1+0.2 equals
 * 0.3); text compares without regard to case; across kinds, numbers < text < booleans.
 */
export function compare(left: Scalar, right: Scalar): number | ErrorValue {
  if (isError(left)) return left;
  if (isError(right)) return right;
  const a = isEmpty(left) ? emptyLike(right) : left;
  const b = isEmpty(right) ? emptyLike(a) : right;
  // Both empty (or, unreachably past the checks above, an error): equal.
  if (typeof a === "object" || typeof b === "object") return 0;
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (typeof a === "number" && typeof b === "number") {
    if (a === b) return 0;
    // Further apart than the 15th significant digit can reach, they differ however they round; only
    // numbers this close are rounded to 15 digits to compare (so 0.1+0.2 equals 0.3).
    if (Math.abs(a - b) > 1e-13 * Math.max(Math.abs(a), Math.abs(b))) return a < b ? -1 : 1;
    const x = fifteen(a);
    const y = fifteen(b);
    return x === y ? 0 : x < y ? -1 : 1;
  }
  if (typeof a === "string" && typeof b === "string") {
    const x = a.toLowerCase();
    const y = b.toLowerCase();
    return x === y ? 0 : x < y ? -1 : 1;
  }
  return Number(a) - Number(b);
}

/** What an empty cell stands for beside another value. */
function emptyLike(other: Scalar): Scalar {
  if (typeof other === "number") return 0;
  if (typeof other === "string") return "";
  if (typeof other === "boolean") return false;
  return EMPTY;
}

/** The longest text a cell holds (Excel's 32,767): a longer result is `#VALUE!`. */
export const LONGEST_TEXT = 32_767;

export function textResult(text: string): string | ErrorValue {
  return text.length > LONGEST_TEXT ? error("#VALUE!") : text;
}
