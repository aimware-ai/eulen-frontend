/**
 * Typed and pasted text in a number field, normalized before it is parsed (docs/design/components/
 * NumberField.md §Behavior). Digits in either system are left to the parser, which reads both. The
 * separators are not: the parser only reads the interface locale's own, so `1,234.5` in Arabic would
 * be read as 1. Here every comma becomes the locale's thousands separator and every point its decimal
 * mark, in either the Western or the Arabic form, so both read the same in both languages.
 */

/** A point that marks decimals: full stop, the Arabic decimal separator, the full-width full stop. */
const DECIMAL_MARK = /[.٫．]/u;

/** A comma that separates thousands: comma, the Arabic thousands separator, Arabic comma, full-width. */
const GROUP_MARK = /[,٬،，]/u;

/** Spaces a pasted number may carry between its groups. */
const SPACE = /\s/u;

export interface Separators {
  decimal: string;
  group: string;
}

/** The decimal mark and thousands separator the locale formats numbers with. */
export function separatorsFor(locale: string): Separators {
  const parts = new Intl.NumberFormat(locale).formatToParts(11111.1);
  return {
    decimal: parts.find((part) => part.type === "decimal")?.value ?? ".",
    group: parts.find((part) => part.type === "group")?.value ?? ",",
  };
}

export interface NormalizedText {
  text: string;
  /** Where the caret belongs in the normalized text. */
  caret: number;
}

/** A digit in any system the parser reads: Western, Arabic-Indic, Persian, full-width. */
const DIGIT = /\p{Nd}/u;

/**
 * The text with its separators in the locale's form and its spaces removed, and the caret moved with
 * it; or `null` when the text has more decimal marks than the field takes (one, or none for whole
 * numbers) or more digits after the mark than it keeps, which the field refuses rather than rounds.
 */
export function normalizeNumberText(
  text: string,
  caret: number,
  separators: Separators,
  decimals: number,
): NormalizedText | null {
  let normalized = "";
  let movedCaret = caret;
  let marks = 0;
  let fractionDigits = 0;
  // The caret counts UTF-16 code units, as the input's selection does.
  let offset = 0;
  for (const character of text) {
    const before = offset;
    offset += character.length;
    if (SPACE.test(character)) {
      if (before < caret) movedCaret -= character.length;
      continue;
    }
    if (DECIMAL_MARK.test(character)) {
      marks += 1;
      normalized += separators.decimal;
    } else if (GROUP_MARK.test(character)) {
      normalized += separators.group;
    } else {
      if (marks > 0 && DIGIT.test(character)) fractionDigits += 1;
      normalized += character;
    }
  }
  if (marks > (decimals > 0 ? 1 : 0) || fractionDigits > decimals) return null;
  return { text: normalized, caret: movedCaret };
}

/** Digits of other systems by the code point of their zero; each runs on to nine. */
const ZEROS = [0x0660, 0x06f0, 0xff10];

/** Every minus a number may be written with: hyphen-minus, minus sign, full-width and dashes. */
const MINUS = /[-−－‒–—﹣]/gu;

/**
 * The number that normalized text writes, or `null` when it writes none: to tell what was typed from
 * what the field keeps once it is left. It reads what the field lets through (digits in any system, a
 * minus, the locale's separators and the direction marks the locale formats with).
 */
export function readNumberText(text: string, separators: Separators): number | null {
  let western = "";
  for (const character of text.replaceAll(/\p{Cf}/gu, "").replaceAll(MINUS, "-")) {
    const code = character.codePointAt(0) ?? 0;
    const zero = ZEROS.find((start) => code >= start && code <= start + 9);
    if (zero !== undefined) western += String(code - zero);
    else if (character === separators.decimal) western += ".";
    else if (character !== separators.group) western += character;
  }
  if (western === "" || western === "-") return null;
  const number = Number(western);
  return Number.isFinite(number) ? number : null;
}
