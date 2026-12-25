/**
 * The ways an answer may mark a formula, made one: `\(…\)` and `\[…\]` become `$$…$$`, the only one the
 * renderer reads (`math.ts`). Markdown reads `\(` as an escaped bracket, so this runs before it. The
 * rule is the one eulen-backend exports an answer by (`workspace/export/message_content.py`,
 * `_one_delimiter`), so a formula on the page is a formula in the file.
 *
 * The text keeps its length, so the backend's offsets of citations and diagrams still hold.
 */

/** Anything up to the end of the paragraph, which no formula or inline code crosses. */
const WITHIN = String.raw`(?:(?!\n[ \t]*\n)[\s\S])+?`;

/** The same, up to where another bracketed formula opens. */
const FORMULA = String.raw`(?:(?!\n[ \t]*\n|(?<!\\)\\[(\[])[\s\S])+?`;

/**
 * Code and an escaped backslash, which are read past; then a formula in each of its forms. The first
 * alternative that matches wins, so a bracket in code is code.
 */
const DELIMITED = new RegExp(
  [
    "^ {0,3}(?<fence>`{3,}|~{3,})[\\s\\S]*?(?:^ {0,3}\\k<fence>[`~]*[ \\t]*$|(?![\\s\\S]))",
    `(?<!\`)(?<ticks>\`+)(?!\`)${WITHIN}(?<!\`)\\k<ticks>(?!\`)`,
    String.raw`\$\$(?<dollars>${WITHIN})\$\$`,
    String.raw`\\\\`,
    String.raw`\\\((?<inline>${FORMULA})\\\)`,
    String.raw`\\\[(?<display>${FORMULA})\\\]`,
  ].join("|"),
  "gmu",
);

/** What tells `\(x^2\)` from an escaped bracket around words, `\[see note\]`, or a number. */
const FORMULA_SIGN = /[\\^_={}+<>*/]|^\s*[A-Za-z]\s*$/u;

/**
 * A formula over several lines stands on its own only where each `$$` has a line to itself. Written any
 * other way, the parser would drop its first line and read the rest of the answer as part of it, so
 * its line breaks, which mean nothing in TeX, become spaces.
 */
function between(tex: string, before: string, after: string): string {
  const alone =
    /^[ \t]*\n/u.test(tex) &&
    /\n[ \t]*$/u.test(tex) &&
    /(?:^|\n)[ \t]*$/u.test(before) &&
    /^[ \t]*(?:\n|$)/u.test(after);
  return `$$${alone ? tex : tex.replaceAll("\n", " ")}$$`;
}

export function oneDelimiter(text: string): string {
  if (!/\$\$|\\[([]/u.test(text)) return text;
  let written = "";
  let cursor = 0;
  for (const match of text.matchAll(DELIMITED)) {
    const dollars = match.groups?.["dollars"];
    const bracketed = match.groups?.["inline"] ?? match.groups?.["display"];
    const tex = dollars ?? bracketed;
    if (tex === undefined) continue;
    if (dollars === undefined && (tex.includes("$$") || !FORMULA_SIGN.test(tex))) continue;
    const end = match.index + match[0].length;
    written +=
      text.slice(cursor, match.index) + between(tex, text.slice(0, match.index), text.slice(end));
    cursor = end;
  }
  return written + text.slice(cursor);
}
