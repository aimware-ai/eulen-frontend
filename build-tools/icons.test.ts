import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "../src/lib/api/zod";
import {
  ICO_SIZES,
  MARK_HEIGHT,
  MARK_WIDTH,
  MASCOT,
  PUBLIC_DIR,
  RASTERS,
  TILE,
  manifest,
  masters,
  packIco,
  placement,
  pngSize,
  tileSvg,
} from "./icons.ts";

const file = (name: string) => new Uint8Array(readFileSync(`${PUBLIC_DIR}${name}`));

describe("the icons (16-brand.md §6)", () => {
  it("shows the approved small mark in the tab, Royal Blue on light and the lighter blue on dark", () => {
    const svg = readFileSync(`${PUBLIC_DIR}favicon.svg`, "utf8");
    expect(svg).toBe(masters().smallSvg);
    expect(svg).toContain(".m{fill:#0035D0}");
    expect(svg).toContain("@media (prefers-color-scheme: dark){.m{fill:#4F90F5}}");
  });

  it("draws every other icon as the app icon: an Ivory mascot on a Royal Blue tile", () => {
    const marks = masters();
    const rounded = tileSvg("rounded", 512, marks);
    expect(rounded).toContain(`fill="${TILE}"`);
    expect(rounded).toContain(`fill="${MASCOT}"`);
    expect(rounded).toContain('rx="229.0688"');
    expect(rounded).toContain("translate(220.41 204.8) scale(1.08)");
    expect(tileSvg("full-bleed", 180, marks)).not.toContain("rx=");
  });

  it("uses the small mark where the mark is drawn 28 px tall or less, the standard one above", () => {
    const marks = masters();
    expect(tileSvg("rounded", 32, marks)).toContain(marks.small);
    expect(tileSvg("rounded", 48, marks)).toContain(marks.standard);
  });

  it("keeps a maskable icon's mark inside the circle every mask leaves visible", () => {
    const { x, y, scale } = placement("maskable");
    const corners = [
      [x, y],
      [x + MARK_WIDTH * scale, y],
      [x, y + MARK_HEIGHT * scale],
      [x + MARK_WIDTH * scale, y + MARK_HEIGHT * scale],
    ];
    // The safe zone: a circle of 40% of the tile's width around its centre.
    for (const [cx, cy] of corners) {
      expect(Math.hypot(cx! - 512, cy! - 512)).toBeLessThanOrEqual(1024 * 0.4);
    }
  });

  it("writes each picture at its size", () => {
    for (const raster of RASTERS) {
      expect({ file: raster.file, ...pngSize(file(raster.file)) }).toEqual({
        file: raster.file,
        width: raster.size,
        height: raster.size,
      });
    }
  });

  it("packs the ICO's 16, 32 and 48 px images as PNGs with a valid directory", () => {
    const ico = file("favicon.ico");
    const view = new DataView(ico.buffer, ico.byteOffset, ico.byteLength);
    expect([view.getUint16(0, true), view.getUint16(2, true)]).toEqual([0, 1]);
    expect(view.getUint16(4, true)).toBe(ICO_SIZES.length);
    ICO_SIZES.forEach((size, index) => {
      const entry = 6 + 16 * index;
      expect([view.getUint8(entry), view.getUint8(entry + 1)]).toEqual([size, size]);
      const length = view.getUint32(entry + 8, true);
      const offset = view.getUint32(entry + 12, true);
      expect(offset + length).toBeLessThanOrEqual(ico.length);
      expect(pngSize(ico.subarray(offset, offset + length))).toEqual({ width: size, height: size });
    });
  });

  it("refuses an ICO image larger than the format holds", () => {
    expect(() => packIco([{ size: 300, png: new Uint8Array(8) }])).toThrow("1–256");
  });

  it("names the app and lists its icons in the manifest, as written", () => {
    expect(readFileSync(`${PUBLIC_DIR}manifest.webmanifest`, "utf8")).toBe(manifest());
    const parsed = z
      .object({ name: z.string(), icons: z.array(z.object({ purpose: z.string() })) })
      .parse(JSON.parse(manifest()));
    expect(parsed.name).toBe("Eulen");
    expect(parsed.icons.map((icon) => icon.purpose)).toEqual([
      "any",
      "any",
      "maskable",
      "maskable",
    ]);
  });
});
