/**
 * A formula read into tokens (31-writer-architecture.md §17.11): the lexicon Excel's formulas use, as
 * the backend's own reading of them does (eulen-backend `writer_content.validate_formula`, on openpyxl's
 * tokenizer): numbers, text in double quotes (`""` a quote inside), `TRUE`/`FALSE`, error literals,
 * cell references with `$`, sheet names bare or in single quotes (`''` a quote inside), names and
 * functions, operators, parentheses, commas, semicolons and braces for array constants. Bounded: a
 * formula longer than `MAX_LENGTH` or with more than `MAX_TOKENS` tokens is not read.
 */

/** The longest formula read (Excel's limit); the backend stores at most 1,000 characters. */
export const MAX_LENGTH = 8_192;
/** The most tokens one formula may have. */
export const MAX_TOKENS = 4_096;

export type Token =
  | { type: "number"; value: number }
  | { type: "text"; value: string }
  | { type: "error"; value: string }
  /** A sheet name in single quotes, before its `!`. */
  | { type: "quotedSheet"; value: string }
  /** A word: a reference (`A1`, `$B$2`, `A`, `12` in `A:A` or `1:1`), a name, a function, TRUE, FALSE. */
  | { type: "word"; value: string }
  | { type: "operator"; value: string }
  | { type: "open" }
  | { type: "close" }
  | { type: "comma" }
  | { type: "semicolon" }
  | { type: "braceOpen" }
  | { type: "braceClose" }
  | { type: "bang" }
  /** Space between two operands: Excel's intersection of ranges. */
  | { type: "space" };

/** Arabic-Indic and Eastern Arabic-Indic digits, Arabic's decimal mark and comma, outside quotes. */
export function normalize(formula: string): string {
  let out = "";
  let quote: string | null = null;
  for (let index = 0; index < formula.length; index += 1) {
    const character = formula.charAt(index);
    if (quote !== null) {
      out += character;
      if (character === quote) {
        if (formula.charAt(index + 1) === quote) {
          out += quote;
          index += 1;
        } else {
          quote = null;
        }
      }
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      out += character;
      continue;
    }
    const code = character.charCodeAt(0);
    if (code >= 0x0660 && code <= 0x0669) out += String(code - 0x0660);
    else if (code >= 0x06f0 && code <= 0x06f9) out += String(code - 0x06f0);
    else if (character === "٫") out += ".";
    else if (character === "،") out += ",";
    else out += character;
  }
  return out;
}

/* Sticky (`y`): each matches at the index it is given, read in place, never on a copy of the rest. */
const NUMBER = /(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
/** A word: letters (any script, for sheet names), digits, `_`, `.`, `$`, `\`, `?` as names allow. */
const WORD = /[\p{L}\p{N}_.$\\?]+/uy;
const ERROR = /#(?:DIV\/0!|VALUE!|REF!|NAME\?|N\/A|NUM!|NULL!)/iy;

/**
 * Text in quotes from `start` (the opening quote): its characters, a doubled quote standing for one, and
 * the index after the closing quote; null when it never closes.
 */
function readQuoted(
  source: string,
  start: number,
  quote: string,
): { text: string; end: number } | null {
  let text = "";
  let position = start + 1;
  for (;;) {
    if (position >= source.length) return null;
    const next = source.charAt(position);
    if (next === quote) {
      if (source.charAt(position + 1) !== quote) return { text, end: position + 1 };
      text += quote;
      position += 2;
      continue;
    }
    text += next;
    position += 1;
  }
}

/** A sticky pattern's match at `index`, or null. */
function at(pattern: RegExp, source: string, index: number): string | null {
  pattern.lastIndex = index;
  return pattern.exec(source)?.[0] ?? null;
}
const TWO = new Set(["<=", ">=", "<>"]);
const ONE = new Set(["+", "-", "*", "/", "^", "&", "=", "<", ">", "%", ":"]);

/** Whether a token ends an operand, so a space after it and an operand before the next is an intersection. */
function endsOperand(token: Token | undefined): boolean {
  return (
    token !== undefined &&
    (token.type === "word" || token.type === "close" || token.type === "number")
  );
}

/** The formula as tokens, or null where it cannot be read (an unterminated quote, an unknown character). */
export function tokenize(source: string): Token[] | null {
  if (source.length > MAX_LENGTH) return null;
  const tokens: Token[] = [];
  let index = 0;
  let pendingSpace = false;
  while (index < source.length) {
    if (tokens.length > MAX_TOKENS) return null;
    const character = source.charAt(index);
    if (/\s/.test(character)) {
      pendingSpace = true;
      index += 1;
      continue;
    }
    // A space between two operands is an intersection; elsewhere it is nothing.
    const startsOperand =
      character === "'" || character === "(" || at(WORD, source, index) !== null;
    if (pendingSpace && startsOperand && endsOperand(tokens.at(-1))) tokens.push({ type: "space" });
    pendingSpace = false;

    if (character === '"' || character === "'") {
      const quoted = readQuoted(source, index, character);
      if (quoted === null) return null;
      tokens.push(
        character === '"'
          ? { type: "text", value: quoted.text }
          : { type: "quotedSheet", value: quoted.text },
      );
      index = quoted.end;
      continue;
    }
    if (character === "#") {
      const match = at(ERROR, source, index);
      if (match === null) return null;
      tokens.push({ type: "error", value: match.toUpperCase() });
      index += match.length;
      continue;
    }
    // A number, unless the same characters read as a longer word (a name such as `1A`).
    const number = at(NUMBER, source, index);
    const word = at(WORD, source, index);
    if (number !== null && (word === null || word.length <= number.length)) {
      tokens.push({ type: "number", value: Number(number) });
      index += number.length;
      continue;
    }
    if (word !== null) {
      tokens.push({ type: "word", value: word });
      index += word.length;
      continue;
    }
    const two = source.slice(index, index + 2);
    if (TWO.has(two)) {
      tokens.push({ type: "operator", value: two });
      index += 2;
      continue;
    }
    if (ONE.has(character)) {
      tokens.push({ type: "operator", value: character });
      index += 1;
      continue;
    }
    if (character === "(") tokens.push({ type: "open" });
    else if (character === ")") tokens.push({ type: "close" });
    else if (character === ",") tokens.push({ type: "comma" });
    else if (character === ";") tokens.push({ type: "semicolon" });
    else if (character === "{") tokens.push({ type: "braceOpen" });
    else if (character === "}") tokens.push({ type: "braceClose" });
    else if (character === "!") tokens.push({ type: "bang" });
    else return null;
    index += 1;
  }
  return tokens;
}
