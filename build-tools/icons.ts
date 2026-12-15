import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** This file's folder. Paths are joined to it, since Vite rewrites a `new URL(…, import.meta.url)`. */
const HERE = dirname(fileURLToPath(import.meta.url));

/**
 * Eulen's browser and app icons (docs/design/16-brand.md §3 and §6, founder decision of 2026-12-14,
 * 12-design-system.md D37), written to `public/` and committed. Regenerate with `pnpm icons`.
 *
 * - **The browser tab** shows the small mark on a clear ground, Royal Blue on light chrome and the
 *   lighter blue on dark (`favicon.svg`, which is `brand/eulen-mark-small.svg` itself: its own
 *   `prefers-color-scheme` rules pick the color).
 * - **Every file that cannot follow the appearance** is the app icon, an Ivory mascot on a Royal Blue
 *   tile, which reads on any chrome: `favicon.ico` (16, 32 and 48 px) for browsers without SVG icons,
 *   the Apple touch icon, and the web-app icons with their maskable variants.
 *
 * The tiles are drawn from the approved masters' geometry: the mark 62% of the tile's height,
 * optically centred (`brand/eulen-app-icon.svg`); the small mark (enlarged eyes) wherever the mark is
 * drawn 28 px tall or less (§3, Minimum size). The Apple touch icon is full-bleed, since iOS rounds its
 * corners itself and fills transparency with black. A maskable icon keeps the mark inside the circle
 * of 80% of the tile that every platform's mask leaves visible, at 50% of the tile's height.
 *
 * Pictures are drawn by Chromium (`@playwright/test`'s, already a dev dependency) from these SVGs, so
 * the PNGs match how a browser draws the masters. Rasterizing is not bit-identical across machines, so
 * `icons.test.ts` checks the sources, the sizes and the ICO's structure rather than the pixels.
 */

const brand = (file: string) => join(HERE, "..", "docs", "design", "brand", file);

/** The app icon's colors (16-brand.md §3): Royal Blue, and Ivory for the mascot. */
export const TILE = "#0035D0";
export const MASCOT = "#FAF9F7";

/** The masters' shared view box: the mascot's silhouette, 522.27 × 589.27. */
export const MARK_WIDTH = 522.27;
export const MARK_HEIGHT = 589.27;

/** The mark's outline, from a master (the one `<path>` it draws). */
export function markPath(svg: string): string {
  const paths = [...svg.matchAll(/<path\b[^>]*\sd="([^"]+)"/g)];
  if (paths.length !== 1) throw new Error(`expected one path, found ${paths.length}`);
  return paths[0]![1]!;
}

export type Tile = "rounded" | "full-bleed" | "maskable";

/** The approved app icon's placement on a 1024 tile: the mark 62% of its height, optically centred. */
const APP_ICON = { x: 220.41, y: 204.8, scale: 1.08, radius: 229.0688 };

/** Where the mark sits on a 1024 tile, and how large. */
export function placement(tile: Tile): { x: number; y: number; scale: number } {
  if (tile !== "maskable") return { x: APP_ICON.x, y: APP_ICON.y, scale: APP_ICON.scale };
  // Half the tile's height, centred, keeping the master's optical drop (11 units at 1.08) in scale.
  const scale = (1024 * 0.5) / MARK_HEIGHT;
  const drop = (APP_ICON.y - (1024 - MARK_HEIGHT * APP_ICON.scale) / 2) * (scale / APP_ICON.scale);
  return {
    x: (1024 - MARK_WIDTH * scale) / 2,
    y: (1024 - MARK_HEIGHT * scale) / 2 + drop,
    scale,
  };
}

/** An app-icon tile as SVG, drawn at `size` px, with the small mark when the mark is 28 px or less. */
export function tileSvg(
  tile: Tile,
  size: number,
  marks: { standard: string; small: string },
): string {
  const { x, y, scale } = placement(tile);
  const drawnHeight = (MARK_HEIGHT * scale * size) / 1024;
  const path = drawnHeight <= 28 ? marks.small : marks.standard;
  const radius = tile === "rounded" ? ` rx="${APP_ICON.radius}"` : "";
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="${size}" height="${size}">`,
    `<rect width="1024" height="1024"${radius} fill="${TILE}"/>`,
    `<g transform="translate(${round(x)} ${round(y)}) scale(${round(scale)})">`,
    `<path fill="${MASCOT}" fill-rule="evenodd" d="${path}"/>`,
    `</g></svg>`,
  ].join("");
}

function round(value: number): number {
  return Math.round(value * 1e4) / 1e4;
}

/** Every raster file: its name, size and tile. */
export const RASTERS = [
  { file: "apple-touch-icon.png", size: 180, tile: "full-bleed" },
  { file: "icon-192.png", size: 192, tile: "rounded" },
  { file: "icon-512.png", size: 512, tile: "rounded" },
  { file: "icon-maskable-192.png", size: 192, tile: "maskable" },
  { file: "icon-maskable-512.png", size: 512, tile: "maskable" },
] as const satisfies readonly { file: string; size: number; tile: Tile }[];

/** The sizes inside `favicon.ico`, each a rounded tile. */
export const ICO_SIZES = [16, 32, 48] as const;

/**
 * An ICO file holding PNG images (supported by every browser that reads ICO icons since Windows Vista's
 * format change): a 6-byte header, a 16-byte entry per image, then the images.
 */
export function packIco(images: readonly { size: number; png: Uint8Array }[]): Uint8Array {
  const header = 6 + 16 * images.length;
  const total = images.reduce((sum, image) => sum + image.png.length, header);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type: icon
  view.setUint16(4, images.length, true);
  let offset = header;
  images.forEach((image, index) => {
    if (image.size < 1 || image.size > 256)
      throw new Error(`an ICO image is 1–256 px: ${image.size}`);
    const entry = 6 + 16 * index;
    view.setUint8(entry, image.size === 256 ? 0 : image.size); // width (0 means 256)
    view.setUint8(entry + 1, image.size === 256 ? 0 : image.size); // height
    view.setUint8(entry + 2, 0); // no palette
    view.setUint8(entry + 3, 0); // reserved
    view.setUint16(entry + 4, 1, true); // color planes
    view.setUint16(entry + 6, 32, true); // bits per pixel
    view.setUint32(entry + 8, image.png.length, true);
    view.setUint32(entry + 12, offset, true);
    out.set(image.png, offset);
    offset += image.png.length;
  });
  return out;
}

/** A PNG's width and height, from its IHDR chunk. */
export function pngSize(png: Uint8Array): { width: number; height: number } {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!signature.every((byte, index) => png[index] === byte)) throw new Error("not a PNG");
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** The web app manifest: the name and the icons, nothing that changes how the app opens. */
export function manifest(): string {
  const icons = RASTERS.filter((raster) => raster.file.startsWith("icon-")).map((raster) => ({
    src: `/${raster.file}`,
    sizes: `${raster.size}x${raster.size}`,
    type: "image/png",
    purpose: raster.tile === "maskable" ? "maskable" : "any",
  }));
  return `${JSON.stringify({ name: "Eulen", short_name: "Eulen", start_url: "/", icons }, null, 2)}\n`;
}

/** Where the icons are written. */
export const PUBLIC_DIR = `${join(HERE, "..", "public")}/`;

export function masters(): { standard: string; small: string; smallSvg: string } {
  const smallSvg = readFileSync(brand("eulen-mark-small.svg"), "utf8");
  return {
    standard: markPath(readFileSync(brand("eulen-mark.svg"), "utf8")),
    small: markPath(smallSvg),
    smallSvg,
  };
}

async function main(): Promise<void> {
  const { chromium } = await import("@playwright/test");
  const marks = masters();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    const draw = async (svg: string, size: number): Promise<Uint8Array> => {
      await page.setViewportSize({ width: size, height: size });
      await page.setContent(
        `<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block}</style>${svg}`,
      );
      return page.screenshot({
        omitBackground: true,
        clip: { x: 0, y: 0, width: size, height: size },
      });
    };
    mkdirSync(PUBLIC_DIR, { recursive: true });
    writeFileSync(`${PUBLIC_DIR}favicon.svg`, marks.smallSvg);
    const ico = [];
    for (const size of ICO_SIZES)
      ico.push({ size, png: await draw(tileSvg("rounded", size, marks), size) });
    writeFileSync(`${PUBLIC_DIR}favicon.ico`, packIco(ico));
    for (const raster of RASTERS) {
      writeFileSync(
        `${PUBLIC_DIR}${raster.file}`,
        await draw(tileSvg(raster.tile, raster.size, marks), raster.size),
      );
    }
    writeFileSync(`${PUBLIC_DIR}manifest.webmanifest`, manifest());
  } finally {
    await browser.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
