/**
 * The comparison form of a name, as eulen-backend's `accounts.reference.normalise` makes it, so a list
 * filtered here matches what the server would: compatibility forms composed, the kashida, harakat and
 * Quranic marks dropped, the letter variants a keyboard offers interchangeably folded (alef with madda or
 * hamza to alef, alef maksura to yeh, teh marbuta to heh), punctuation as space, case folded.
 */

const TATWEEL = /\u0640/g;
const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const FOLDING: Readonly<Record<string, string>> = {
  "\u0622": "\u0627",
  "\u0623": "\u0627",
  "\u0625": "\u0627",
  "\u0671": "\u0627",
  "\u0649": "\u064A",
  "\u0629": "\u0647",
};
const VARIANTS = /[\u0622\u0623\u0625\u0671\u0649\u0629]/g;
const NON_ALPHANUMERIC = /[^\p{L}\p{N}\p{M}_\s]/gu;
const WHITESPACE = /\s+/g;

export function fold(value: string): string {
  return value
    .normalize("NFKC")
    .replace(TATWEEL, "")
    .replace(DIACRITICS, "")
    .replace(VARIANTS, (letter) => FOLDING[letter] ?? letter)
    .replace(NON_ALPHANUMERIC, " ")
    .replace(WHITESPACE, " ")
    .trim()
    .toLowerCase();
}

/** Whether every word of `query` appears in one of `names`, each compared folded, as the server searches. */
export function matchesAll(query: string, names: readonly string[]): boolean {
  const words = fold(query).split(" ").filter(Boolean);
  if (words.length === 0) return true;
  const folded = names.map(fold).join(" ");
  return words.every((word) => folded.includes(word));
}
