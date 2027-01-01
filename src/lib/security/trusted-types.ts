/**
 * Eulen's one Trusted Types policy (FRONTEND_TECH_STACK.md §8.2, "Content Security Policy"). The
 * production policy sends `require-trusted-types-for 'script'` and `trusted-types eulen`, so a string
 * reaches an injection sink (a script's address, raw HTML) only through this module: an address only if
 * it is one of those named here, and HTML only to be read, in a document where nothing runs
 * (`inertDocument`). Model output needs no rule here: its renderer (`src/features/answer`) turns
 * it into elements, never into an HTML string, and its one library that would parse markup through
 * the DOM is given a parser that does not (vite.config.ts, `withoutHtmlSinks`; §3.6).
 */

// Vite's `?worker&url`: the built worker's address (`vite/client` types it); the import plugin cannot
// resolve Vite's query suffix.
// oxlint-disable-next-line import/default
import hashWorkerUrl from "../../features/attachments/hash.worker?worker&url";
// PDF.js's own worker, the legacy build that matches the main-thread code Lector loads
// (`features/reader/pdfjs.ts`; FRONTEND_TECH_STACK.md §3.8).
// oxlint-disable-next-line import/default
import pdfWorkerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker&url";

/** Script addresses the app may load from outside its own origin. */
const SCRIPT_URLS = new Set([
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit",
]);

/**
 * The app's own workers, by name, at the address the build gave each (a file of this origin): a
 * worker's script is an injection sink too, so it is named here like any other script address.
 */
const WORKER_URLS = {
  /** Hashes an attachment before it is uploaded (`features/attachments/hash.ts`). */
  hash: hashWorkerUrl,
  /** Parses and draws a student's PDF off the main thread, for the reader (`features/reader/pdfjs.ts`). */
  pdf: pdfWorkerUrl,
} as const;

export type WorkerName = keyof typeof WORKER_URLS;

const ALLOWED = new Set<string>([...SCRIPT_URLS, ...Object.values(WORKER_URLS)]);

interface Policy {
  createScriptURL(url: string): string;
  createHTML(html: string): string;
}

interface TrustedTypesFactory {
  createPolicy(name: string, rules: Policy): Policy;
}

let policy: Policy | null = null;

declare global {
  interface Window {
    /** Trusted Types, where the browser has them (not in TypeScript's DOM library). */
    trustedTypes?: TrustedTypesFactory;
  }
}

/**
 * `url` as a value a script element's `src` accepts under Trusted Types, or the plain string in a
 * browser without them. Throws for any address the policy does not list.
 */
export function trustedScriptUrl(url: string): string {
  if (!SCRIPT_URLS.has(url)) throw new TypeError("This script address is not allowed");
  const types = window.trustedTypes;
  if (types === undefined) return url;
  return policyFor(types).createScriptURL(url);
}

function policyFor(types: TrustedTypesFactory): Policy {
  policy ??= types.createPolicy("eulen", {
    createScriptURL: (value) => {
      if (!ALLOWED.has(value)) throw new TypeError("This script address is not allowed");
      return value;
    },
    // Any HTML, so what this makes never leaves this module: `inertDocument` alone uses it.
    createHTML: (value) => value,
  });
  return policy;
}

/**
 * `html` (what a paste carries) as a document to read: no script in it runs, no handler is live and
 * nothing it names is fetched. Read from it; never put its elements in the page.
 */
export function inertDocument(html: string): Document {
  const types = window.trustedTypes;
  const trusted = types === undefined ? html : policyFor(types).createHTML(html);
  const read = new DOMParser().parseFromString(trusted, "text/html");
  // The page's policy drops inline styles as they are parsed, in Chromium and WebKit, and bold words
  // copied from a word processor are often told only by one.
  for (const each of read.querySelectorAll<HTMLElement>("[style]")) {
    each.style.cssText = each.getAttribute("style") ?? "";
  }
  return read;
}

/**
 * One of the app's own workers' addresses, as the `Worker` constructor accepts it under Trusted
 * Types, or the plain string in a browser without them.
 */
export function trustedWorkerUrl(name: WorkerName): string {
  const url = WORKER_URLS[name];
  const types = window.trustedTypes;
  return types === undefined ? url : policyFor(types).createScriptURL(url);
}
