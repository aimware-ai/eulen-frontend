/**
 * Initials for an avatar's fallback (components/Avatar.md §Initials): the first letter of the first
 * word and of the last word, or of the only word.
 *
 * - Letters are whole graphemes, so a letter with a mark, or an emoji, is never split.
 * - Latin, Greek and Cyrillic letters are capitalized in the reader's locale.
 * - In Arabic the definite article "ال" at the start of a word is skipped (نورة الخليل → ن خ), and the
 *   two letters are kept apart by a zero-width non-joiner, so each keeps its isolated form instead of
 *   joining into a word that was never written.
 */

const ARABIC_LETTER = /\p{Script=Arabic}/u;
const ARABIC_ARTICLE = "ال";
const ZERO_WIDTH_NON_JOINER = "‌";

function firstGrapheme(word: string): string {
  const [first] = new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(word);
  return first?.segment ?? "";
}

function initialOf(word: string, locale: string | undefined): string {
  const stem =
    word.startsWith(ARABIC_ARTICLE) && word.length > ARABIC_ARTICLE.length
      ? word.slice(ARABIC_ARTICLE.length)
      : word;
  return firstGrapheme(stem).toLocaleUpperCase(locale);
}

export function initialsOf(name: string, locale?: string): string {
  // Words are split on any space; a "word" with no letter, digit or emoji (a lone dash) is skipped.
  const words = name
    .trim()
    .split(/\s+/u)
    .filter((word) => /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(word));
  const first = words[0];
  if (first === undefined) return "";
  const last = words.length > 1 ? words.at(-1) : undefined;
  const letters = [initialOf(first, locale), ...(last ? [initialOf(last, locale)] : [])];
  const separator = letters.every((letter) => ARABIC_LETTER.test(letter))
    ? ZERO_WIDTH_NON_JOINER
    : "";
  return letters.join(separator);
}
