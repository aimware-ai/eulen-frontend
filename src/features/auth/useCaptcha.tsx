import { type ReactNode, useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { appearanceSetting } from "../../lib/appearance/appearance";
import { loadTurnstile, type Turnstile } from "../../lib/auth";
import { useLocale } from "../../lib/i18n/preference";

/** Turnstile's narrowest "flexible" widget (Cloudflare's widget sizes). */
const FLEXIBLE_MIN_WIDTH = 300;

/** What counts as the student starting to use the page: the check loads then, not before. */
const FIRST_INTERACTION = ["pointerdown", "focusin", "keydown"] as const;

/** How long a submit waits for the check to finish before saying it could not run. It waits without a
 * limit once the check has asked the person something: how long they take is theirs. */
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
  token: () => Promise<string>;
  /** Starts a new check, after a token has been spent or refused. */
  reset(): void;
  /** Whether the check could not load or run in this browser. */
  unavailable: boolean;
}

/** A submit waiting for a token, and the timer that ends its wait. */
interface Waiting {
  resolve: (token: string) => void;
  reject: (error: Error) => void;
  limit?: number;
}

/** The appearance the check should match: the page's setting, or the device's. */
function theme(): "light" | "dark" {
  const { appearance } = appearanceSetting();
  if (appearance !== "device") return appearance;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/**
 * The captcha the sign-in server requires on sign-up, password sign-in, recovery and resending a
 * link (`lib/auth/turnstile.ts`). It loads when the student first touches, clicks or types on the
 * page, or when a submit asks for a token, appears only if the student must interact with it, and
 * hands each submit its own token, since a token is used once.
 *
 * Not while the page loads: the check is a third-party script, a challenge page and a widget, and run
 * in the page's first seconds it was most of the sign-in page's Total Blocking Time (FRONTEND_TECH_STACK.md
 * §8.1 B). Typing an address and a password takes far longer than the check needs, and a submit that
 * comes sooner (an autofilled form) waits for it, as it always has.
 *
 * `onInteraction` is told when the check asks something of the person.
 */
export function useCaptcha(onInteraction?: () => void): Captcha {
  const container = useRef<HTMLDivElement>(null);
  const api = useRef<Turnstile | null>(null);
  const widgetId = useRef<string | null>(null);
  const current = useRef<string | null>(null);
  const waiting = useRef<Waiting[]>([]);
  /** Whether the check on screen has asked the person something and not yet answered. */
  const asking = useRef(false);
  const interaction = useEffectEvent(() => {
    asking.current = true;
    for (const { limit } of waiting.current) window.clearTimeout(limit);
    onInteraction?.();
  });
  const limitWait = useCallback((entry: Waiting) => {
    window.clearTimeout(entry.limit);
    entry.limit = window.setTimeout(() => {
      waiting.current = waiting.current.filter((other) => other !== entry);
      entry.reject(new CaptchaUnavailable());
    }, TOKEN_WAIT_MS);
  }, []);
  /** The question is gone, answered or not: whoever still waits is waiting for the check again. */
  const stopAsking = useCallback(() => {
    if (!asking.current) return;
    asking.current = false;
    for (const entry of waiting.current) limitWait(entry);
  }, [limitWait]);
  const [unavailable, setUnavailable] = useState(false);
  const [wanted, setWanted] = useState(false);
  const locale = useLocale();

  useEffect(() => {
    if (wanted) return undefined;
    const start = () => setWanted(true);
    for (const type of FIRST_INTERACTION) document.addEventListener(type, start, { capture: true });
    return () => {
      for (const type of FIRST_INTERACTION) {
        document.removeEventListener(type, start, { capture: true });
      }
    };
  }, [wanted]);

  const settle = useCallback((token: string | null, error?: Error) => {
    const pending = waiting.current;
    waiting.current = [];
    for (const { resolve, reject, limit } of pending) {
      window.clearTimeout(limit);
      if (token !== null) resolve(token);
      else reject(error ?? new CaptchaUnavailable());
    }
  }, []);

  useEffect(() => {
    if (!wanted) return undefined;
    let cancelled = false;
    void loadTurnstile().then(
      (turnstile) => {
        const element = container.current;
        if (cancelled || element === null) return;
        api.current = turnstile;
        const id = turnstile.render(element, {
          sitekey: import.meta.env.VITE_TURNSTILE_SITE_KEY,
          theme: theme(),
          language: locale,
          // "flexible" needs at least 300 px; a narrower column (a 320 px screen) takes "compact". The
          // column is measured, not the element: empty, it is not displayed and has no width yet.
          size:
            (element.parentElement?.clientWidth ?? 0) >= FLEXIBLE_MIN_WIDTH
              ? "flexible"
              : "compact",
          appearance: "interaction-only",
          "refresh-expired": "manual",
          callback: (token) => {
            stopAsking();
            setUnavailable(false);
            if (waiting.current.length > 0) settle(token);
            else current.current = token;
          },
          "error-callback": () => {
            stopAsking();
            current.current = null;
            setUnavailable(true);
            settle(null);
            // Handled here: Turnstile must not also report it.
            return true;
          },
          "before-interactive-callback": interaction,
          "expired-callback": () => {
            current.current = null;
            if (widgetId.current !== null) turnstile.reset(widgetId.current);
          },
          "timeout-callback": () => {
            stopAsking();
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
    );
    return () => {
      cancelled = true;
      if (api.current !== null && widgetId.current !== null) api.current.remove(widgetId.current);
      widgetId.current = null;
      current.current = null;
      stopAsking();
      // A submit still waiting keeps waiting: the check drawn next (in a new language) answers it.
    };
    // A change of language draws the check again, in the new language.
  }, [settle, stopAsking, locale, wanted]);

  const token = useCallback((): Promise<string> => {
    // A submit before any other interaction (an autofilled form) starts the check itself.
    setWanted(true);
    const ready = current.current;
    if (ready !== null) {
      current.current = null;
      return Promise.resolve(ready);
    }
    return new Promise<string>((resolve, reject) => {
      const entry: Waiting = { resolve, reject };
      waiting.current.push(entry);
      if (!asking.current) limitWait(entry);
    });
  }, [limitWait]);

  const reset = useCallback(() => {
    current.current = null;
    stopAsking();
    if (api.current !== null && widgetId.current !== null) api.current.reset(widgetId.current);
  }, [stopAsking]);

  return {
    widget: <div ref={container} className="eulen-auth-captcha" />,
    token,
    reset,
    unavailable,
  };
}
