import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { appearanceSetting } from "../../lib/appearance/appearance";
import { loadTurnstile, type Turnstile } from "../../lib/auth";
import { whenIdle } from "../../lib/idle";
import { useLocale } from "../../lib/i18n/preference";

/** Turnstile's narrowest "flexible" widget (Cloudflare's widget sizes). */
const FLEXIBLE_MIN_WIDTH = 300;

/** How long a submit waits for the check to finish before saying it could not run. */
const TOKEN_WAIT_MS = 30_000;

export class CaptchaUnavailable extends Error {
  constructor() {
    super("The security check could not run");
    this.name = "CaptchaUnavailable";
  }
}

export interface Captcha {
  /** Where the check draws itself when it needs the student; usually it passes unseen. */
  widget: ReactNode;
  /** A fresh, single-use token, waiting for the check if it is still running. */
  token(): Promise<string>;
  /** Starts a new check, after a token has been spent or refused. */
  reset(): void;
  /** Whether the check could not load or run in this browser. */
  unavailable: boolean;
}

/** The appearance the check should match: the page's setting, or the device's. */
function theme(): "light" | "dark" {
  const { appearance } = appearanceSetting();
  if (appearance !== "device") return appearance;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/**
 * The captcha the sign-in server requires on sign-up, password sign-in, recovery and resending a
 * link (`lib/auth/turnstile.ts`). It runs as soon as the form is on screen, appears only if the
 * student must interact with it, and hands each submit its own token, since a token is used once.
 */
export function useCaptcha(): Captcha {
  const container = useRef<HTMLDivElement>(null);
  const api = useRef<Turnstile | null>(null);
  const widgetId = useRef<string | null>(null);
  const current = useRef<string | null>(null);
  const waiting = useRef<{ resolve: (token: string) => void; reject: (error: Error) => void }[]>(
    [],
  );
  const [unavailable, setUnavailable] = useState(false);
  const locale = useLocale();

  const settle = useCallback((token: string | null, error?: Error) => {
    const pending = waiting.current;
    waiting.current = [];
    for (const { resolve, reject } of pending) {
      if (token !== null) resolve(token);
      else reject(error ?? new CaptchaUnavailable());
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    // The check loads once the page is loaded and idle: the form shows first, and the check has long
    // finished by the time anyone has typed an address and a password (a submit waits for it anyway).
    const cancelLoad = whenIdle(
      () =>
        void loadTurnstile().then(
          (turnstile) => {
            const element = container.current;
            if (cancelled || element === null) return;
            api.current = turnstile;
            const id = turnstile.render(element, {
              sitekey: import.meta.env.VITE_TURNSTILE_SITE_KEY,
              theme: theme(),
              language: locale,
              // "flexible" needs at least 300 px; a narrower column (a 320 px screen) takes "compact".
              size: element.clientWidth >= FLEXIBLE_MIN_WIDTH ? "flexible" : "compact",
              appearance: "interaction-only",
              "refresh-expired": "manual",
              callback: (token) => {
                setUnavailable(false);
                if (waiting.current.length > 0) settle(token);
                else current.current = token;
              },
              "error-callback": () => {
                current.current = null;
                setUnavailable(true);
                settle(null);
                // Handled here: Turnstile must not also report it.
                return true;
              },
              "expired-callback": () => {
                current.current = null;
                if (widgetId.current !== null) turnstile.reset(widgetId.current);
              },
              "timeout-callback": () => {
                current.current = null;
                if (widgetId.current !== null) turnstile.reset(widgetId.current);
              },
            });
            widgetId.current = id ?? null;
          },
          () => {
            if (cancelled) return;
            setUnavailable(true);
            settle(null);
          },
        ),
    );
    return () => {
      cancelled = true;
      cancelLoad();
      if (api.current !== null && widgetId.current !== null) api.current.remove(widgetId.current);
      widgetId.current = null;
      current.current = null;
      // A submit still waiting keeps waiting: the check drawn next (in a new language) answers it.
    };
    // A change of language draws the check again, in the new language.
  }, [settle, locale]);

  const token = useCallback((): Promise<string> => {
    const ready = current.current;
    if (ready !== null) {
      current.current = null;
      return Promise.resolve(ready);
    }
    return new Promise<string>((resolve, reject) => {
      const entry = { resolve, reject };
      waiting.current.push(entry);
      setTimeout(() => {
        if (!waiting.current.includes(entry)) return;
        waiting.current = waiting.current.filter((item) => item !== entry);
        reject(new CaptchaUnavailable());
      }, TOKEN_WAIT_MS);
    });
  }, []);

  const reset = useCallback(() => {
    current.current = null;
    if (api.current !== null && widgetId.current !== null) api.current.reset(widgetId.current);
  }, []);

  return {
    widget: <div ref={container} className="eulen-auth-captcha" />,
    token,
    reset,
    unavailable,
  };
}
