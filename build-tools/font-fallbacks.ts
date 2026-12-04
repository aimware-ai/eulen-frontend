import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createFontStack } from "@capsizecss/core";
import arial from "@capsizecss/metrics/arial";
import { fromBuffer } from "@capsizecss/unpack";
import { create, type Font } from "fontkitten";

/**
 * Metric-matched fallbacks for the interface typefaces (docs/design/04-type.md §4,
 * FRONTEND_TECH_STACK.md §5.3): while Inter or Rubik is still loading, text is drawn in a local Arial
 * resized and given the web font's ascent, descent and line gap, so the swap to the web font moves as
 * little as possible.
 *
 * The values are computed from the font files the app actually ships (Fontsource's Regular files)
 * against Arial's published metrics, and written to `src/styles/font-fallbacks.css`. That file is
 * committed; `build-tools/font-fallbacks.test.ts` recomputes it and fails if it has drifted, for
 * example after a font update. Regenerate with `pnpm fonts:fallbacks`.
 *
 * - **Width** (`size-adjust`) is matched from Latin text, the script Capsize can weigh; a fallback
 *   face covers every script its family ships except Arabic.
 * - **Arabic** gets no fallback face: it falls through the stack to the system's interface font,
 *   which measured closer to Rubik's Arabic than any resized Arial (2026-12-04, Chromium on Windows:
 *   the sign-in screen's text widths moved 5 px on the swap from the system font, 70 px from Arial).
 * - **Both weights.** Regular falls back to Arial and SemiBold to Arial Bold, each matched to its own
 *   weight's file, so a label stays bold while it waits (the interface sets `font-synthesis: none`).
 * - **Only what the web font draws.** Each face covers the characters the family's files actually
 *   have, so after the fonts load every character is drawn exactly as it would be without fallbacks.
 */

const require = createRequire(import.meta.url);

/** Where the generated stylesheet lives. */
export const FALLBACKS_FILE = fileURLToPath(
  new URL("../src/styles/font-fallbacks.css", import.meta.url),
);

/**
 * Arial Bold's metrics, which Capsize does not publish: measured with Capsize's own reader
 * (`@capsizecss/unpack`) from Windows 11's `arialbd.ttf` (version 7.00) on 2026-12-04. The same
 * reading of `arial.ttf` gives exactly Capsize's published Arial, the check that the method agrees.
 */
export const ARIAL_BOLD = {
  familyName: "Arial",
  fullName: "Arial Bold",
  postscriptName: "Arial-BoldMT",
  capHeight: 1466,
  ascent: 1854,
  descent: -434,
  lineGap: 67,
  unitsPerEm: 2048,
  xHeight: 1062,
  xWidthAvg: 983,
  subsets: { latin: { xWidthAvg: 983 }, thai: { xWidthAvg: 1536 } },
} as const;

/** The weights the interface draws (`--weight-regular`, `--weight-semibold`), and Arial's face for each. */
const WEIGHTS = [
  { weight: 400, arial },
  { weight: 600, arial: ARIAL_BOLD },
] as const;

const FAMILIES = [
  { family: "Inter", fontsource: "@fontsource/inter" },
  { family: "Rubik", fontsource: "@fontsource/rubik" },
] as const;

/** A `unicode-range` value as inclusive code point intervals. */
export function parseRange(range: string): [number, number][] {
  return range.split(",").map((part) => {
    const match = /^\s*U\+([0-9A-F]+)(?:-([0-9A-F]+))?\s*$/i.exec(part);
    if (match?.[1] === undefined) throw new Error(`Not a unicode-range part: "${part}"`);
    const first = Number.parseInt(match[1], 16);
    return [first, match[2] === undefined ? first : Number.parseInt(match[2], 16)];
  });
}

const hex = (value: number) => value.toString(16).toUpperCase().padStart(4, "0");

/** Sorted code points as a compact `unicode-range` value. */
export function formatRange(codePoints: readonly number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < codePoints.length;) {
    let j = i;
    while (j + 1 < codePoints.length && codePoints[j + 1] === (codePoints[j] ?? 0) + 1) j++;
    const first = codePoints[i] ?? 0;
    const last = codePoints[j] ?? 0;
    parts.push(first === last ? `U+${hex(first)}` : `U+${hex(first)}-${hex(last)}`);
    i = j + 1;
  }
  return parts.join(",");
}

/** Each subset's `unicode-range`, read from the Fontsource stylesheet the app imports. */
export function unicodeRanges(css: string): Map<string, string> {
  const ranges = new Map<string, string>();
  for (const block of css.split("@font-face").slice(1)) {
    const subset = /files\/[a-z]+-([a-z-]+)-400-normal\.woff2/.exec(block)?.[1];
    const range = /unicode-range:\s*([^;]+);/.exec(block)?.[1]?.trim();
    if (subset === undefined || range === undefined) {
      throw new Error(
        `A Fontsource @font-face block without a subset or a unicode-range:\n${block}`,
      );
    }
    ranges.set(subset, range);
  }
  return ranges;
}

function fontAt(path: string): Font {
  const font = create(readFileSync(path));
  if (!("characterSet" in font)) throw new Error(`${path} is a collection, not one font.`);
  return font;
}

/**
 * The code points the web font actually draws, outside Arabic: in each subset, the characters its
 * file has within the `unicode-range` it serves, in both weights. A fallback face covers exactly
 * these, so a character the web font lacks, in either weight, still falls through the stack as it
 * would without a fallback.
 */
function drawnCodePoints(packageDir: string, family: string): number[] {
  const drawn = new Set<number>();
  for (const [subset, range] of unicodeRanges(readFileSync(`${packageDir}400.css`, "utf8"))) {
    if (subset === "arabic") continue;
    const intervals = parseRange(range);
    const [first, ...others] = WEIGHTS.map(
      ({ weight }) =>
        new Set(
          fontAt(`${packageDir}files/${family.toLowerCase()}-${subset}-${weight}-normal.woff2`)
            .characterSet,
        ),
    );
    for (const codePoint of first ?? []) {
      const served = intervals.some(([low, high]) => codePoint >= low && codePoint <= high);
      if (served && others.every((weight) => weight.has(codePoint))) drawn.add(codePoint);
    }
  }
  return [...drawn].toSorted((a, b) => a - b);
}

function declarations(face: Record<string, unknown>): string {
  return Object.entries(face)
    .map(
      ([name, value]) =>
        `  ${name.replaceAll(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${String(value)};`,
    )
    .join("\n");
}

/** The generated stylesheet, computed from the installed font files. */
export async function fallbackStylesheet(): Promise<string> {
  const rules: string[] = [];
  for (const { family, fontsource } of FAMILIES) {
    const packageDir = require.resolve(`${fontsource}/package.json`).replace(/package\.json$/, "");
    const unicodeRange = formatRange(drawnCodePoints(packageDir, family));
    const fallback = `${family} Fallback`;
    for (const { weight, arial: system } of WEIGHTS) {
      const latin = `${packageDir}files/${family.toLowerCase()}-latin-${weight}-normal.woff2`;
      const metrics = await fromBuffer(readFileSync(latin));
      const stack = createFontStack([{ ...metrics, familyName: fallback }, system], {
        fontFaceFormat: "styleObject",
        fontFaceProperties: { fontDisplay: "swap" },
      });
      const computed = stack.fontFaces[0]?.["@font-face"];
      if (computed === undefined) {
        throw new Error(`Capsize returned no fallback face for ${family} ${weight}.`);
      }
      const { fontFamily: _family, src, ...overrides } = computed;
      rules.push(
        `@font-face {\n${declarations({ fontFamily: `"${fallback}"`, src, fontWeight: weight, ...overrides, unicodeRange })}\n}`,
      );
    }
  }
  return `/*
 * Generated by build-tools/font-fallbacks.ts from the installed font files; do not edit by hand.
 * Regenerate with \`pnpm fonts:fallbacks\`. docs/design/04-type.md §4.
 */

${rules.join("\n\n")}
`;
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(FALLBACKS_FILE, await fallbackStylesheet());
}
