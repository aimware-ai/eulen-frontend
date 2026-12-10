import { PDFWorker, version } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { DocumentInitParameters } from "pdfjs-dist/types/src/display/api";
import { trustedWorkerUrl } from "../../lib/security/trusted-types";

/**
 * How PDF.js runs in Eulen (FRONTEND_TECH_STACK.md §3.8; 34-reader-architecture.md §9). A student's PDF is
 * untrusted content, so PDF.js is configured to execute nothing it carries and to load nothing from
 * anywhere but this origin:
 *
 * - **A worker per document, Eulen's own file.** PDF.js parses and draws off the main thread in a
 *   worker built from the same release as its main-thread code (`pdfjs-dist/legacy/build`, the build
 *   Lector loads). Each document's worker is created here, through the Trusted Types policy
 *   (`lib/security/trusted-types.ts`), and given to PDF.js with the document, so PDF.js never makes a
 *   worker from an address of its own choosing; it ends with the document. (A worker shared through
 *   `GlobalWorkerOptions.workerPort` is ended by PDF.js when the first document closes, and the next
 *   document, such as the full reader opened from a conversation's panel, then fails to open.)
 * - **No evaluation.** `isEvalSupported: false`: PDF.js compiles no font program into a function
 *   (the class of GHSA-wgrm-67xf-hhpq). The content policy refuses it anyway; this keeps PDF.js from
 *   trying.
 * - **No scripts and no forms.** Lector's reader draws pages, text and links only: no scripting sandbox
 *   is ever created (the condition of GHSA-hq66-cqwq-w95j), XFA forms are not rendered
 *   (`enableXfa: false`), and the annotation layer draws links only, never forms (`renderForms`
 *   false); a link leaves the file only through `links.ts`'s allowlist of schemes.
 * - **No WebAssembly.** The content policy does not allow compiling it (`build-tools/csp.ts`), so PDF.js
 *   decodes JPEG 2000, JBIG2 and CCITT images with its JavaScript decoders (`useWasm: false`); colour
 *   profiles are then approximated as PDF.js did before 5.x.
 * - **Its auxiliary files from here.** CMaps, the standard fonts and the JavaScript JPEG 2000 decoder are
 *   served from this origin under PDF.js's version (`vite.config.ts`, `pdfjsAssets`); Lector's own
 *   default, a public CDN, is replaced.
 */

const ASSETS = `/assets/pdfjs-${version}/`;

/** A worker for one document; `end` stops it once the document is closed. */
export function documentWorker(): { worker: PDFWorker; end: () => void } {
  const port = new Worker(trustedWorkerUrl("pdf"), { type: "module" });
  const worker = PDFWorker.create({ port });
  return {
    worker,
    end: () => {
      worker.destroy();
      port.terminate();
    },
  };
}

/** What every document is opened with, over Lector's defaults (its `documentOptions`). */
export const DOCUMENT_OPTIONS: Partial<DocumentInitParameters> = {
  isEvalSupported: false,
  enableXfa: false,
  useWasm: false,
  wasmUrl: `${ASSETS}wasm/`,
  cMapUrl: `${ASSETS}cmaps/`,
  cMapPacked: true,
  standardFontDataUrl: `${ASSETS}standard_fonts/`,
  // No colour profiles are fetched without WebAssembly to apply them.
  iccUrl: undefined,
};
