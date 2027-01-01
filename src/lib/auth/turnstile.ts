import { logger } from "../log/log";
import { trustedScriptUrl } from "../security/trusted-types";

/**
 * Cloudflare Turnstile, the captcha the sign-in server requires on sign-up, password sign-in, password
 * recovery and resending a confirmation (each refused with `captcha_failed` without a token; observed
 * against GoTrue v2.197.0 with eulen-backend's configuration, 2026-12-04). Loaded from Cloudflare only
 * when a form that needs it is on screen, through the explicit-render API, which the CSP allows
 * (`script-src` and `frame-src https://challenges.cloudflare.com`, FRONTEND_TECH_STACK.md §8.2).
 */

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

const log = logger("captcha");

export interface TurnstileOptions {
  sitekey: string;
  callback: (token: string) => void;
  "error-callback": (code: string) => boolean | void;
  "expired-callback": () => void;
  "timeout-callback": () => void;
  /** The check could not pass the person unseen, and is about to ask something of them. */
  "before-interactive-callback": () => void;
  theme: "light" | "dark";
  language: string;
  size: "flexible" | "compact";
  appearance: "interaction-only";
  "refresh-expired": "manual";
}

export interface Turnstile {
  render(container: HTMLElement, options: TurnstileOptions): string | undefined;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

let loading: Promise<Turnstile> | null = null;

declare global {
  interface Window {
    /** Turnstile's API, once its script has loaded. */
    turnstile?: Turnstile;
  }
}

function loaded(): Turnstile | undefined {
  return window.turnstile;
}

/** Loads Turnstile once per page. A failed load can be tried again. */
export function loadTurnstile(): Promise<Turnstile> {
  const ready = loaded();
  if (ready !== undefined) return Promise.resolve(ready);
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    // Under Trusted Types a script address must come from the policy (`security/trusted-types.ts`).
    script.src = trustedScriptUrl(SCRIPT_URL);
    script.async = true;
    script.addEventListener("load", () => {
      const turnstile = loaded();
      if (turnstile === undefined) reject(new Error("Turnstile loaded without its API"));
      else resolve(turnstile);
    });
    script.addEventListener("error", () => reject(new Error("Turnstile did not load")));
    document.head.append(script);
  }).catch((error: unknown) => {
    loading = null;
    log.warn("The captcha could not load");
    throw error;
  });
  return loading;
}
