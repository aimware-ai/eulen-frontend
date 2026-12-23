/**
 * The addresses sign-in passes through, and the values they carry.
 *
 * **One-time values never stay in the address bar** (FRONTEND_TECH_STACK.md §8.2, "One-time
 * parameters"). An email link lands on `/verify` and an OAuth redirect on `/auth/callback` with a
 * `code`, a `token_hash` or an error in the query or the fragment. `captureAuthRedirect` runs first
 * thing in `main.tsx`, before logging, error monitoring or the router start: it reads those values into
 * memory and removes them with `history.replaceState`, so they never reach browser history, a monitored
 * page address or a `Referer`. The route then takes them once.
 */

export const VERIFY_PATH = "/verify";
export const OAUTH_CALLBACK_PATH = "/auth/callback";

/**
 * The flows that send an email link, so a failure can say which. eulen-backend builds every link itself
 * as `/verify?token_hash=…&type=…` (`account_email.verification_link`) and ignores the return address
 * the client asked for, so the link's `type` names the flow; an explicit `flow` wins where one is given.
 */
export type EmailFlow = "signup" | "recovery" | "email_change";

export interface AuthRedirect {
  path: typeof VERIFY_PATH | typeof OAUTH_CALLBACK_PATH;
  /** A PKCE authorization code, exchanged once with the verifier this browser kept. */
  code: string | null;
  /** An email link's hashed token, verified once (the server's own email links carry `code` instead). */
  tokenHash: string | null;
  /** The email-link type that goes with `tokenHash`. */
  type: string | null;
  flow: EmailFlow | null;
  /** The redirect's own error, such as `access_denied`. */
  error: string | null;
  errorCode: string | null;
}

let captured: AuthRedirect | null = null;

function emailFlow(value: string | null): EmailFlow | null {
  return value === "signup" || value === "recovery" || value === "email_change" ? value : null;
}

/**
 * Reads the auth values from the current address when it is one of the two auth routes, and removes
 * every query and fragment value from the address bar. Call once, before anything else runs.
 */
export function captureAuthRedirect(
  location: Location = window.location,
  history: History = window.history,
): void {
  const path = location.pathname.replace(/\/+$/, "") || "/";
  if (path !== VERIFY_PATH && path !== OAUTH_CALLBACK_PATH) return;
  const query = new URLSearchParams(location.search);
  // The sign-in server reports some outcomes in the fragment as well as, or instead of, the query.
  const fragment = new URLSearchParams(location.hash.replace(/^#/, ""));
  const read = (name: string) => query.get(name) ?? fragment.get(name);
  captured = {
    path,
    code: read("code"),
    tokenHash: read("token_hash"),
    type: read("type"),
    flow: emailFlow(read("flow")) ?? emailFlow(read("type")),
    error: read("error"),
    errorCode: read("error_code"),
  };
  if (location.search !== "" || location.hash !== "") {
    history.replaceState(history.state, "", path);
  }
}

/** The values captured for `path`, handed over once: a second call gets `null`. */
export function takeAuthRedirect(path: AuthRedirect["path"]): AuthRedirect | null {
  if (captured === null || captured.path !== path) return null;
  const redirect = captured;
  captured = null;
  return redirect;
}

/** Routes a return path must never point back to, since arriving there signed in loops or misleads. */
const AUTH_PATHS = new Set([
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
  VERIFY_PATH,
  OAUTH_CALLBACK_PATH,
]);

/**
 * `value` as a path inside this app to return to after signing in, or `null` when it is not one: only
 * a same-origin path (with its query and fragment), never another origin, a protocol-relative address
 * or an auth route.
 */
export function safeReturnPath(
  value: unknown,
  origin: string = window.location.origin,
): string | null {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return null;
  if (value.includes("\\")) return null;
  let url: URL;
  try {
    url = new URL(value, origin);
  } catch {
    return null;
  }
  if (url.origin !== origin) return null;
  // Dot segments can resolve to a path that starts with `//` ("/..//evil.example"), which a browser
  // would read as another origin.
  if (url.pathname.startsWith("//")) return null;
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (AUTH_PATHS.has(path)) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

const RETURN_KEY = "eulen.auth.return";

/**
 * Keeps where to return after an OAuth sign-in, for this tab only: the provider's round trip leaves the
 * app, and the redirect address stays exactly what the sign-in server allows.
 */
export function rememberReturnPath(path: string | null): void {
  try {
    if (path === null) window.sessionStorage.removeItem(RETURN_KEY);
    else window.sessionStorage.setItem(RETURN_KEY, path);
  } catch {
    // Without session storage the student lands on the home page instead.
  }
}

/** The path `rememberReturnPath` kept, handed over once. */
export function takeReturnPath(): string | null {
  try {
    const path = window.sessionStorage.getItem(RETURN_KEY);
    window.sessionStorage.removeItem(RETURN_KEY);
    return safeReturnPath(path);
  } catch {
    return null;
  }
}

const SIGN_UP_RETURN_KEY = "eulen.auth.signUpReturn";
/**
 * How long an email sign-up's return path is kept: a day. The confirmation link lives an hour
 * (eulen-backend `GOTRUE_MAILER_OTP_EXP`), and a resent one an hour from then.
 */
const SIGN_UP_RETURN_MS = 24 * 60 * 60 * 1000;

/**
 * Keeps where an email sign-up was headed (a plan chosen on the marketing site: `/plans?interval=year`,
 * 38-site-structure.md Q12), for when its confirmation link is opened. The link comes back in another
 * tab, so the path is kept in this browser rather than this tab. `eulen-backend` builds the link without
 * a return address by design (`account_email.verification_link`), so a link opened on another device
 * lands on the home page, as before.
 */
export function rememberSignUpReturn(path: string | null, now: number = Date.now()): void {
  try {
    if (path === null) window.localStorage.removeItem(SIGN_UP_RETURN_KEY);
    else window.localStorage.setItem(SIGN_UP_RETURN_KEY, JSON.stringify({ path, at: now }));
  } catch {
    // Without storage the student lands on the home page once confirmed.
  }
}

/** The path `rememberSignUpReturn` kept, if it is still fresh and still a path in the app, handed over once. */
export function takeSignUpReturn(now: number = Date.now()): string | null {
  try {
    const kept = window.localStorage.getItem(SIGN_UP_RETURN_KEY);
    window.localStorage.removeItem(SIGN_UP_RETURN_KEY);
    if (kept === null) return null;
    const value: unknown = JSON.parse(kept);
    if (typeof value !== "object" || value === null) return null;
    const { path, at } = value as { path?: unknown; at?: unknown };
    if (typeof at !== "number" || now - at > SIGN_UP_RETURN_MS || now < at) return null;
    return safeReturnPath(path);
  } catch {
    return null;
  }
}
