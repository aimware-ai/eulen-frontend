/** First Strong Isolate and Pop Directional Isolate, by code point: no invisible character in the source. */
const FSI = String.fromCodePoint(0x2068);
const PDI = String.fromCodePoint(0x2069);

/**
 * A value a person wrote (a name, a title) placed inside a sentence of the interface's: isolated
 * (FSI … PDI), so it keeps its own direction and does not reorder the sentence around it (CLAUDE.md §5).
 */
export function isolate(text: string): string {
  return `${FSI}${text}${PDI}`;
}
