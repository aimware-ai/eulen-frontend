// @vitest-environment node
// Reads the installed font files from disk, as the generator does at build time.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  FALLBACKS_FILE,
  fallbackStylesheet,
  formatRange,
  parseRange,
  unicodeRanges,
} from "./font-fallbacks.ts";

/** A descriptor's value in one generated `@font-face` block. */
function read(face: string, name: string): string {
  return new RegExp(`${name}: ([^;]+);`).exec(face)?.[1] ?? "";
}

describe("the metric-matched font fallbacks", () => {
  it("are what the installed font files give (run `pnpm fonts:fallbacks` after a font update)", async () => {
    expect(readFileSync(FALLBACKS_FILE, "utf8")).toBe(await fallbackStylesheet());
  });

  it("give each weight of Inter and Rubik its own resized Arial, only where the web font draws", async () => {
    const faces = (await fallbackStylesheet()).split("@font-face").slice(1);
    expect(faces.map((face) => [read(face, "font-family"), read(face, "font-weight")])).toEqual([
      ['"Inter Fallback"', "400"],
      ['"Inter Fallback"', "600"],
      ['"Rubik Fallback"', "400"],
      ['"Rubik Fallback"', "600"],
    ]);
    for (const face of faces) {
      const bold = read(face, "font-weight") === "600";
      expect(read(face, "src")).toBe(
        bold ? "local('Arial Bold'), local('Arial-BoldMT')" : "local('Arial'), local('ArialMT')",
      );
      expect(read(face, "size-adjust")).toMatch(/^\d+(\.\d+)?%$/);
      const covered = (codePoint: number) =>
        parseRange(read(face, "unicode-range")).some(([a, b]) => codePoint >= a && codePoint <= b);
      expect(covered(0x41)).toBe(true); // A
      expect(covered(0x0627)).toBe(false); // Arabic alef: the system's interface font draws it
      expect(covered(0x0007)).toBe(false); // a control character no file draws
    }
  });

  it("writes and reads unicode ranges", () => {
    expect(formatRange([0x20, 0x21, 0x22, 0x41, 0x2010, 0x2011])).toBe(
      "U+0020-0022,U+0041,U+2010-2011",
    );
    expect(formatRange([])).toBe("");
    expect(parseRange("U+0000-00FF, U+0131")).toEqual([
      [0x0, 0xff],
      [0x131, 0x131],
    ]);
    expect(() => parseRange("U+00??")).toThrow(/Not a unicode-range part/);
  });

  it("reads each subset's range from a Fontsource stylesheet, and refuses one it cannot read", () => {
    const css = `@font-face { src: url(./files/rubik-arabic-400-normal.woff2) format('woff2'); unicode-range: U+0600-06FF; }
@font-face { src: url(./files/rubik-latin-ext-400-normal.woff2) format('woff2'); unicode-range: U+0100-02BA; }`;
    expect([...unicodeRanges(css)]).toEqual([
      ["arabic", "U+0600-06FF"],
      ["latin-ext", "U+0100-02BA"],
    ]);
    expect(() => unicodeRanges("@font-face { src: url(./files/x.woff2); }")).toThrow(
      /without a subset/,
    );
  });
});
