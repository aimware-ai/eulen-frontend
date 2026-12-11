/**
 * A formula as typed in Arabic, read as formulas are written (31-writer-architecture.md §17.11, W31):
 * Arabic-Indic and Eastern Arabic-Indic digits become Western digits, Arabic's decimal mark `٫` a point
 * and its comma `،` and semicolon `؛` a comma, everywhere but inside text in double quotes and in sheet names, quoted
 * (`'ورقة ١'!A1`) or bare (`ورقة١!A1`), which keep their own characters. Applied where a formula is
 * typed or pasted (`sheet.ts`, `understand`), so what is saved, calculated and exported is one formula
 * every spreadsheet application reads. Not applied where a formula is read: a stored formula is
 * calculated as the exported file carries it, so the app and the spreadsheet application agree.
 * Small and dependency-free: the Writer's own chunk carries it, the engine's chunk need not.
 */

/** A character a bare name or reference may hold: a run of these followed by `!` is a sheet name. */
const NAME_CHARACTER = /[\p{L}\p{N}_.$\\?]/u;

function western(character: string): string {
  const code = character.charCodeAt(0);
  if (code >= 0x0660 && code <= 0x0669) return String(code - 0x0660);
  if (code >= 0x06f0 && code <= 0x06f9) return String(code - 0x06f0);
  if (character === "٫") return ".";
  // Arabic's comma, and the semicolon Arabic spreadsheets separate arguments with.
  if (character === "،" || character === "؛") return ",";
  return character;
}

export function normalize(formula: string): string {
  let out = "";
  let index = 0;
  while (index < formula.length) {
    const character = formula.charAt(index);
    if (character === '"' || character === "'") {
      // Kept as written to its closing quote; a doubled quote is a quote inside.
      let end = index + 1;
      while (end < formula.length) {
        if (formula.charAt(end) === character) {
          if (formula.charAt(end + 1) === character) end += 2;
          else break;
        } else {
          end += 1;
        }
      }
      out += formula.slice(index, end + 1);
      index = end + 1;
      continue;
    }
    if (NAME_CHARACTER.test(character)) {
      let end = index + 1;
      while (end < formula.length && NAME_CHARACTER.test(formula.charAt(end))) end += 1;
      const word = formula.slice(index, end);
      out += formula.charAt(end) === "!" ? word : Array.from(word, western).join("");
      index = end;
      continue;
    }
    out += western(character);
    index += 1;
  }
  return out;
}
