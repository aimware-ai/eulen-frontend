/**
 * Finding a cited sentence in a page's text (34-reader-architecture.md §8, R4). The quote comes from the
 * backend's reading of the file and the page's text from PDF.js's, and the two rarely agree character for
 * character: PDF.js often leaves out the spaces between words (it places words, it does not always write
 * the space), splits a word across lines with a hyphen, writes ligatures as one character ("ﬁ"), and the
 * two readers choose different quotation marks and dashes. So both are compared in a folded form (no
 * white space, no soft hyphens or line-end hyphens, compatibility forms, one case, one kind of quote
 * and dash, no tatweel), and the match is mapped back to the page's own characters, which is what a
 * highlight is drawn from.
 *
 * When the whole quote is not on the page (it runs on to the next page, or the readers differ too
 * much), its opening is looked for; failing that, nothing is claimed, and the caller marks the
 * passage's area from the backend's rectangle instead (`bbox`), or only the page.
 */

/** Where a quote sits in a page's text: offsets into the concatenation of its items' strings. */
export interface TextMatch {
  start: number;
  /** Exclusive. */
  end: number;
  /** Whether the whole quote was found, or only its opening. */
  whole: boolean;
}

/** How much of a quote's opening, folded, is enough to place it when the whole is not on the page. */
const OPENING = 48;

const QUOTES: Readonly<Record<string, string>> = {
  "\u2018": "'",
  "\u2019": "'",
  "\u201A": "'",
  "\u201B": "'",
  "\u2032": "'",
  "\u201C": '"',
  "\u201D": '"',
  "\u201E": '"',
  "\u201F": '"',
  "\u2033": '"',
  "\u00AB": '"',
  "\u00BB": '"',
  "\u2010": "-",
  "\u2011": "-",
  "\u2012": "-",
  "\u2013": "-",
  "\u2014": "-",
  "\u2212": "-",
};

// White space, the soft hyphen, the tatweel, and the invisible format and direction marks.
const SKIPPED = new RegExp(
  "[\\s\\u00AD\\u0640\\u200B-\\u200F\\u2028\\u2029\\u202A-\\u202E\\u2060-\\u2064\\uFEFF]",
  "u",
);

/** One character of the source in its folded form (possibly empty, possibly several characters). */
function foldChar(char: string): string {
  if (SKIPPED.test(char)) return "";
  const mapped = QUOTES[char] ?? char;
  return mapped.normalize("NFKC").toLowerCase();
}

/**
 * A text folded for matching, and for every folded character the index in the source it came from.
 * A hyphen at the end of a line followed by the rest of the word ("diffe-\nrent") is dropped.
 */
export function fold(text: string): { folded: string; origin: number[] } {
  let folded = "";
  const origin: number[] = [];
  // Code points, not UTF-16 units: a character outside the Basic Multilingual Plane folds as one.
  const chars = Array.from(text);
  let index = 0;
  for (let position = 0; position < chars.length; position += 1) {
    const char = chars[position] ?? "";
    const next = chars[position + 1] ?? "";
    const isLineEndHyphen = (char === "-" || char === "‐") && /[\r\n]/.test(next);
    if (!isLineEndHyphen) {
      for (const piece of foldChar(char)) {
        folded += piece;
        origin.push(index);
      }
    }
    index += char.length;
  }
  return { folded, origin };
}

/**
 * The quote's place in `pageText` (the concatenation of a page's text items, as PDF.js and Lector
 * address it), or null when it cannot be placed with confidence.
 */
export function locateQuote(pageText: string, quote: string): TextMatch | null {
  const page = fold(pageText);
  const wanted = fold(quote).folded;
  if (wanted.length === 0 || page.folded.length === 0) return null;
  const toSource = (from: number, to: number, whole: boolean): TextMatch | null => {
    const start = page.origin[from];
    const last = page.origin[to - 1];
    if (start === undefined || last === undefined) return null;
    // The end is after the whole of the last source character (a surrogate pair is two units).
    const lastChar = String.fromCodePoint(pageText.codePointAt(last) ?? 0);
    return { start, end: last + lastChar.length, whole };
  };

  const exact = page.folded.indexOf(wanted);
  if (exact !== -1) return toSource(exact, exact + wanted.length, true);

  // The opening only: the quote runs on past this page, or its end differs between the two readings.
  if (wanted.length <= OPENING) return null;
  const opening = wanted.slice(0, OPENING);
  const at = page.folded.indexOf(opening);
  // An opening that occurs twice could be either: nothing is claimed.
  if (at === -1 || page.folded.indexOf(opening, at + 1) !== -1) return null;
  // Only what was matched is marked: the rest of the quote is not claimed to be here.
  return toSource(at, at + OPENING, false);
}
