import { columnNumber, SHEET_LIMITS } from "../sheet";
import { LITERAL_ERRORS, type ErrorCode, type Scalar } from "./values";
import { normalize, type Token, tokenize } from "./tokens";

/**
 * A formula read into a tree (31-writer-architecture.md §17.11), by Excel's precedence, from the
 * tightest: a range's `:` and the intersection's space; negation; `%`; `^` (left to right, so 2^3^2 is
 * 64); `*` and `/`; `+` and `-`; `&`; then `=`, `<>`, `<`, `>`, `<=`, `>=`. Negation binds tighter than
 * `^`, so -2^2 is 4, as in Excel.
 *
 * What this app does not evaluate is read as `unsupported` rather than guessed at (W30): a union of
 * ranges, a range built from a function's result, an implicit-intersection `@`, a nesting deeper than
 * `MAX_DEPTH`. A name that is not a reference, a function call or a boolean is `#NAME?`, as Excel says.
 */

/** The deepest nesting read: deeper is not evaluated here (Excel's own limit is 64 levels of functions). */
export const MAX_DEPTH = 256;

/** One corner of a reference: its column and row from 1; null for the whole row or column (`A:A`, `1:1`). */
export interface Corner {
  column: number | null;
  row: number | null;
}

export type Node =
  | { kind: "number"; value: number }
  | { kind: "text"; value: string }
  | { kind: "boolean"; value: boolean }
  | { kind: "error"; code: ErrorCode }
  | { kind: "array"; rows: Scalar[][] }
  /** A cell or a rectangle, on a named sheet or (null) the formula's own. */
  | { kind: "reference"; sheet: string | null; start: Corner; end: Corner }
  | { kind: "name"; name: string }
  | { kind: "negate"; operand: Node }
  | { kind: "plus"; operand: Node }
  | { kind: "percent"; operand: Node }
  | { kind: "binary"; operator: string; left: Node; right: Node }
  | { kind: "intersect"; left: Node; right: Node }
  /** A call, by its name in capitals without Excel's `_xlfn.`/`_xlws.` prefixes; an omitted argument is null. */
  | { kind: "call"; name: string; args: (Node | null)[] }
  | { kind: "unsupported" };

const UNSUPPORTED: Node = { kind: "unsupported" };

class Unreadable extends Error {}

const CELL = /^\$?([A-Za-z]{1,3})\$?([1-9]\d{0,6})$/;
const COLUMN = /^\$?([A-Za-z]{1,3})$/;
const ROW = /^\$?([1-9]\d{0,6})$/;

function cellCorner(word: string): Corner | null {
  const match = CELL.exec(word);
  if (match === null) return null;
  const column = columnNumber((match[1] ?? "").toUpperCase());
  const row = Number(match[2]);
  if (column > SHEET_LIMITS.columns || row > SHEET_LIMITS.rows) return null;
  return { column, row };
}

function columnCorner(word: string): Corner | null {
  const match = COLUMN.exec(word);
  if (match === null) return null;
  const column = columnNumber((match[1] ?? "").toUpperCase());
  return column > SHEET_LIMITS.columns ? null : { column, row: null };
}

function rowCorner(word: string): Corner | null {
  const match = ROW.exec(word);
  if (match === null) return null;
  const row = Number(match[1]);
  return row > SHEET_LIMITS.rows ? null : { column: null, row };
}

/** A function's name as Excel stores it, without the prefixes newer functions are saved with. */
function functionName(word: string): string {
  let name = word.toUpperCase();
  for (;;) {
    if (name.startsWith("_XLFN.")) name = name.slice(6);
    else if (name.startsWith("_XLWS.")) name = name.slice(6);
    else return name;
  }
}

class Parser {
  private position = 0;
  private depth = 0;

  constructor(private readonly tokens: Token[]) {}

  private peek(offset = 0): Token | undefined {
    return this.tokens[this.position + offset];
  }

  private next(): Token | undefined {
    const token = this.tokens[this.position];
    this.position += 1;
    return token;
  }

  private isOperator(value: string, offset = 0): boolean {
    const token = this.peek(offset);
    return token?.type === "operator" && token.value === value;
  }

  private enter() {
    this.depth += 1;
    if (this.depth > MAX_DEPTH) throw new TooDeep();
  }

  private leave() {
    this.depth -= 1;
  }

  parse(): Node {
    const node = this.comparison();
    if (this.position !== this.tokens.length) throw new Unreadable();
    return node;
  }

  private comparison(): Node {
    let left = this.concatenation();
    for (;;) {
      const token = this.peek();
      if (token?.type === "operator" && ["=", "<>", "<", ">", "<=", ">="].includes(token.value)) {
        this.next();
        left = { kind: "binary", operator: token.value, left, right: this.concatenation() };
      } else {
        return left;
      }
    }
  }

  private concatenation(): Node {
    let left = this.additive();
    while (this.isOperator("&")) {
      this.next();
      left = { kind: "binary", operator: "&", left, right: this.additive() };
    }
    return left;
  }

  private additive(): Node {
    let left = this.multiplicative();
    while (this.isOperator("+") || this.isOperator("-")) {
      const operator = this.isOperator("+") ? "+" : "-";
      this.next();
      left = { kind: "binary", operator, left, right: this.multiplicative() };
    }
    return left;
  }

  private multiplicative(): Node {
    let left = this.power();
    while (this.isOperator("*") || this.isOperator("/")) {
      const operator = this.isOperator("*") ? "*" : "/";
      this.next();
      left = { kind: "binary", operator, left, right: this.power() };
    }
    return left;
  }

  private power(): Node {
    let left = this.percent();
    while (this.isOperator("^")) {
      this.next();
      left = { kind: "binary", operator: "^", left, right: this.percent() };
    }
    return left;
  }

  private percent(): Node {
    let operand = this.unary();
    while (this.isOperator("%")) {
      this.next();
      operand = { kind: "percent", operand };
    }
    return operand;
  }

  private unary(): Node {
    if (this.isOperator("-") || this.isOperator("+")) {
      const negate = this.isOperator("-");
      this.next();
      this.enter();
      const operand = this.unary();
      this.leave();
      return negate ? { kind: "negate", operand } : { kind: "plus", operand };
    }
    return this.intersection();
  }

  private intersection(): Node {
    let left = this.primary();
    while (this.peek()?.type === "space") {
      this.next();
      left = { kind: "intersect", left, right: this.primary() };
    }
    return left;
  }

  private primary(): Node {
    const token = this.next();
    if (token === undefined) throw new Unreadable();
    switch (token.type) {
      case "number":
        return this.maybeRowRange(token) ?? { kind: "number", value: token.value };
      case "text":
        return { kind: "text", value: token.value };
      case "error": {
        const code = LITERAL_ERRORS.get(token.value);
        if (code === undefined) throw new Unreadable();
        return { kind: "error", code };
      }
      case "open": {
        this.enter();
        const inner = this.comparison();
        this.leave();
        // `(A1,B1)` is a union of references, which this app does not evaluate.
        if (this.peek()?.type === "comma") return this.skipToClose();
        if (this.next()?.type !== "close") throw new Unreadable();
        return inner;
      }
      case "braceOpen":
        return this.array();
      case "quotedSheet": {
        if (this.next()?.type !== "bang") throw new Unreadable();
        return this.reference(token.value);
      }
      case "word":
        return this.word(token.value);
      default:
        throw new Unreadable();
    }
  }

  /** A row range written with numbers (`1:3`); the tokenizer reads `1` as a number. */
  private maybeRowRange(token: { value: number }): Node | null {
    if (!this.isOperator(":")) return null;
    const after = this.peek(1);
    if (after?.type !== "number" && after?.type !== "word") return null;
    const start = rowCorner(String(token.value));
    const end = rowCorner(after.type === "number" ? String(after.value) : after.value);
    if (start === null || end === null) return null;
    this.position += 2;
    return { kind: "reference", sheet: null, start, end };
  }

  private word(word: string): Node {
    // A sheet name before `!`.
    if (this.peek()?.type === "bang") {
      this.next();
      return this.reference(word);
    }
    if (this.peek()?.type === "open") {
      this.next();
      return this.call(functionName(word));
    }
    const upper = word.toUpperCase();
    if (upper === "TRUE" || upper === "FALSE") return { kind: "boolean", value: upper === "TRUE" };
    this.position -= 1;
    const reference = this.tryReference(null);
    if (reference !== null) return reference;
    this.position += 1;
    return { kind: "name", name: upper };
  }

  /** A reference after its sheet (`Sheet!A1`, `'My sheet'!A1:B2`, `Data!A:A`). */
  private reference(sheet: string): Node {
    const reference = this.tryReference(sheet);
    if (reference === null) throw new Unreadable();
    return reference;
  }

  /**
   * A cell, a rectangle, whole columns or whole rows, starting at the current token; null where the
   * tokens there are not a reference.
   */
  private tryReference(sheet: string | null): Node | null {
    const first = this.peek();
    const firstText =
      first?.type === "word" ? first.value : first?.type === "number" ? String(first.value) : null;
    if (firstText === null) return null;
    const cell = cellCorner(firstText);
    const ranged = this.isOperator(":", 1);
    if (!ranged) {
      if (cell === null) return null;
      this.position += 1;
      return { kind: "reference", sheet, start: cell, end: cell };
    }
    const second = this.peek(2);
    const secondText =
      second?.type === "word"
        ? second.value
        : second?.type === "number"
          ? String(second.value)
          : null;
    if (secondText === null) return null;
    const corners =
      cell !== null
        ? [cell, cellCorner(secondText)]
        : columnCorner(firstText) !== null
          ? [columnCorner(firstText), columnCorner(secondText)]
          : [rowCorner(firstText), rowCorner(secondText)];
    const [start, end] = corners;
    if (start === null || start === undefined || end === null || end === undefined) return null;
    this.position += 3;
    return { kind: "reference", sheet, start, end };
  }

  private call(name: string): Node {
    this.enter();
    const args: (Node | null)[] = [];
    if (this.peek()?.type === "close") {
      this.next();
      this.leave();
      return { kind: "call", name, args };
    }
    for (;;) {
      const token = this.peek();
      if (token?.type === "comma" || token?.type === "close") args.push(null);
      else args.push(this.comparison());
      const after = this.next();
      if (after?.type === "close") break;
      if (after?.type !== "comma") throw new Unreadable();
    }
    this.leave();
    return { kind: "call", name, args };
  }

  /** An array constant: rows separated by `;`, values by `,`; plain values only. */
  private array(): Node {
    const rows: Scalar[][] = [[]];
    for (;;) {
      const value = this.arrayValue();
      rows.at(-1)?.push(value);
      const after = this.next();
      if (after?.type === "braceClose") break;
      if (after?.type === "semicolon") rows.push([]);
      else if (after?.type !== "comma") throw new Unreadable();
    }
    const width = rows[0]?.length ?? 0;
    if (rows.some((row) => row.length !== width)) throw new Unreadable();
    return { kind: "array", rows };
  }

  private arrayValue(): Scalar {
    let sign = 1;
    while (this.isOperator("-") || this.isOperator("+")) {
      if (this.isOperator("-")) sign = -sign;
      this.next();
    }
    const token = this.next();
    if (token?.type === "number") return sign * token.value;
    if (sign !== 1) throw new Unreadable();
    if (token?.type === "text") return token.value;
    if (token?.type === "error") {
      const code = LITERAL_ERRORS.get(token.value);
      if (code !== undefined) return { kind: "error", code };
    }
    if (token?.type === "word") {
      const upper = token.value.toUpperCase();
      if (upper === "TRUE" || upper === "FALSE") return upper === "TRUE";
    }
    throw new Unreadable();
  }

  /** A construct read past without evaluating it: up to the parenthesis that closes it. */
  private skipToClose(): Node {
    let level = 1;
    while (level > 0) {
      const token = this.next();
      if (token === undefined) throw new Unreadable();
      if (token.type === "open") level += 1;
      else if (token.type === "close") level -= 1;
    }
    return UNSUPPORTED;
  }
}

class TooDeep extends Error {}

/** What a formula stored without its `=` reads as; null where it cannot be read at all. */
export function parseFormula(formula: string): Node | null {
  const tokens = tokenize(normalize(formula));
  if (tokens === null) return null;
  if (tokens.length === 0) return null;
  try {
    return new Parser(tokens).parse();
  } catch (problem) {
    if (problem instanceof TooDeep) return UNSUPPORTED;
    if (problem instanceof Unreadable) return null;
    throw problem;
  }
}
