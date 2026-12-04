import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

/**
 * Files worth compressing: text. Fonts (WOFF2) and images are compressed already. Source maps are
 * never served (§3.16: uploaded to Sentry, then deleted), so they get no copies that could outlive them.
 */
const TEXT = /\.(?:html|js|mjs|css|svg|json|txt|webmanifest|xml)$/i;

/**
 * Writes a Brotli (`.br`) and a gzip (`.gz`) copy beside every text file under `directory`, which Caddy
 * serves as they are (`precompressed br gzip`), so nothing is compressed per request
 * (FRONTEND_TECH_STACK.md §8.3, "Compression"). Node's own zlib, at the highest levels.
 */
export function precompress(directory: string): void {
  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      precompress(path);
      continue;
    }
    if (!TEXT.test(entry)) continue;
    const content = readFileSync(path);
    writeFileSync(
      `${path}.br`,
      brotliCompressSync(content, {
        params: {
          [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
          [constants.BROTLI_PARAM_SIZE_HINT]: content.length,
        },
      }),
    );
    writeFileSync(`${path}.gz`, gzipSync(content, { level: 9 }));
  }
}
