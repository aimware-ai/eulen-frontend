// @vitest-environment node
// Reads the installed font files from disk, as the generator does at build time.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FALLBACKS_FILE, fallbackStylesheet, unicodeRanges } from "./font-fallbacks.ts";

describe("the metric-matched font fallbacks", () => {
  it("are what the installed font files give (run `pnpm fonts:fallbacks` after a font update)", async () => {
    expect(readFileSync(FALLBACKS_FILE, "utf8")).toBe(await fallbackStylesheet());
  });

  it("give Inter and Rubik a resized Arial for every script they ship but Arabic", async () => {
    const faces = (await fallbackStylesheet()).split("@font-face").slice(1);
    expect(faces.map((face) => /font-family: "([^"]+)"/.exec(face)?.[1])).toEqual([
      "Inter Fallback",
      "Rubik Fallback",
    ]);
    for (const face of faces) {
      expect(face).toContain("src: local('Arial'), local('ArialMT')");
      expect(face).toMatch(/size-adjust: \d+(\.\d+)?%/);
      expect(face).toContain("U+0000-00FF");
      expect(face).not.toContain("U+0600-06FF");
    }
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
