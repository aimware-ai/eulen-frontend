/**
 * Eulen's one Trusted Types policy (FRONTEND_TECH_STACK.md §8.2, "Content Security Policy"). The
 * production policy sends `require-trusted-types-for 'script'` and `trusted-types eulen`, so a string
 * reaches an injection sink (a script's address, raw HTML) only through this module, and only for the
 * exact values it names. Model output needs no rule here: its renderer (`src/features/answer`) turns
 * it into elements, never into an HTML string, and its one library that would parse markup through
 * the DOM is given a parser that does not (vite.config.ts, `withoutHtmlSinks`; §3.6).
 */

/** Script addresses the app may load from outside its own origin. */
const SCRIPT_URLS = new Set([
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit",
]);

interface ScriptUrlPolicy {
  createScriptURL(url: string): string;
}

interface TrustedTypesFactory {
  createPolicy(name: string, rules: { createScriptURL: (url: string) => string }): ScriptUrlPolicy;
}

let policy: ScriptUrlPolicy | null = null;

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
  policy ??= types.createPolicy("eulen", {
    createScriptURL: (value) => {
      if (!SCRIPT_URLS.has(value)) throw new TypeError("This script address is not allowed");
      return value;
    },
  });
  return policy.createScriptURL(url);
}
