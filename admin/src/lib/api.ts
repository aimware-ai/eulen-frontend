import { z } from "../../../src/lib/api/zod";

/**
 * The admin's calls to the console service (eulen-backend `eulen/console`), on this page's own origin
 * under `/api`. The console holds the staff member's session in a cookie script cannot read, signs each
 * call to Eulen's API with who is signed in, and passes the API's answer back as it is. No credential
 * is ever in this code: only the session's anti-forgery token, kept in memory.
 */

/** Longer than the console waits for the API (60 s), so its answer about a slow API arrives first. */
const TIMEOUT_MS = 65_000;

export type FailureKind =
  /** No session, or it ended. */
  | "signed_out"
  /** The API read the request and refused it, for a reason in `code` or `message`. */
  | "refused"
  /** What was asked for does not exist. */
  | "not_found"
  /** No answer came: for a change, nobody can say whether it happened. */
  | "no_answer"
  /** An answer nobody planned for. */
  | "unexpected";

export class AdminError extends Error {
  readonly kind: FailureKind;
  readonly status: number | null;
  /** The API's stable code for a refusal, where it gives one ("card_plan_in_force"). */
  readonly code: string | null;
  /** The API's own words, in English, where it gives them. */
  readonly detail: string | null;

  constructor(
    kind: FailureKind,
    {
      status = null,
      code = null,
      detail = null,
      cause,
    }: {
      status?: number | null;
      code?: string | null;
      detail?: string | null;
      cause?: unknown;
    } = {},
  ) {
    super(detail ?? code ?? kind, cause === undefined ? undefined : { cause });
    this.name = "AdminError";
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}

const sessionSchema = z.object({
  email: z.string(),
  csrf_token: z.string(),
  expires_at: z.string(),
});

const consoleErrorSchema = z.object({
  console_error: z.object({ code: z.string(), message: z.string() }),
});
/** The API's refusals: a code with words, or words alone. A rejected form is a list, which is neither. */
const refusalSchema = z.object({
  detail: z.union([z.object({ code: z.string(), message: z.string() }), z.string()]),
});

/** The signed-in staff member. */
export interface Session {
  email: string;
}

let csrfToken: string | null = null;
const endListeners = new Set<() => void>();

/** Calls back when a request finds the session gone, wherever in the page it was made. */
export function onSessionEnd(listener: () => void): () => void {
  endListeners.add(listener);
  return () => endListeners.delete(listener);
}

function failureOf(status: number, body: unknown): AdminError {
  const fromConsole = consoleErrorSchema.safeParse(body);
  if (fromConsole.success) {
    const { code, message } = fromConsole.data.console_error;
    if (code === "not_signed_in" || code === "not_allowed") {
      return new AdminError("signed_out", { status, code });
    }
    // The API may have done it: only its answer is missing.
    if (code === "api_unreachable") return new AdminError("no_answer", { status, code });
    // Any other is the console's own refusal: what was asked for went no further, or no further than
    // the API's door.
    return status === 404
      ? new AdminError("not_found", { status, code })
      : new AdminError("refused", { status, code, detail: message });
  }
  const refusal = refusalSchema.safeParse(body);
  // A 503 whose words name what is missing ("Stripe did not answer") is worth showing as a refusal is.
  if (refusal.success && (status < 500 || status === 503)) {
    const { detail } = refusal.data;
    const words =
      typeof detail === "string" ? { detail } : { code: detail.code, detail: detail.message };
    return new AdminError(status === 404 ? "not_found" : "refused", { status, ...words });
  }
  // A rejected form: the API lists what was wrong with it, for programs, and does nothing.
  if (status === 422) return new AdminError("refused", { status });
  // The web server in front of the console got no answer from it, which may have come after the change.
  if (status === 502 || status === 504) return new AdminError("no_answer", { status });
  return new AdminError(status === 404 ? "not_found" : "unexpected", { status });
}

async function send(path: string, init: RequestInit): Promise<unknown> {
  let response: Response;
  let body: unknown;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 204) return undefined;
    const text = await response.text();
    try {
      body = JSON.parse(text);
    } catch {
      body = undefined;
    }
  } catch (cause) {
    throw new AdminError("no_answer", { cause });
  }
  if (!response.ok) throw failureOf(response.status, body);
  return body;
}

function parse<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new AdminError("unexpected", { cause: parsed.error });
  return parsed.data;
}

function told(error: unknown): void {
  if (error instanceof AdminError && error.kind === "signed_out") {
    csrfToken = null;
    for (const listener of endListeners) listener();
  }
}

/** Who is signed in, or null when nobody is. */
export async function readSession(): Promise<Session | null> {
  try {
    const session = parse(sessionSchema, await send("/session", { method: "GET" }));
    csrfToken = session.csrf_token;
    return { email: session.email };
  } catch (error) {
    if (error instanceof AdminError && error.kind === "signed_out") {
      csrfToken = null;
      return null;
    }
    throw error;
  }
}

export async function get<T extends z.ZodType>(path: string, schema: T): Promise<z.infer<T>> {
  try {
    return parse(schema, await send(path, { method: "GET" }));
  } catch (error) {
    told(error);
    throw error;
  }
}

/** Sends a change with the session's token, once: what is not known to have failed may have happened. */
async function sendChange(method: "POST" | "PUT", path: string, body?: object): Promise<unknown> {
  const attempt = () =>
    send(path, {
      method,
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken ?? "" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  try {
    return await attempt();
  } catch (error) {
    // Signed in again in another tab: this tab holds the old session's token. The console refused the
    // request before passing it on, so it is safe to send once more with the current one.
    if (!(error instanceof AdminError) || error.code !== "csrf_failed") throw error;
    if ((await readSession()) === null) throw new AdminError("signed_out");
    return attempt();
  }
}

export async function change<T extends z.ZodType>(
  method: "POST" | "PUT",
  path: string,
  body: Readonly<Record<string, unknown>>,
  schema: T,
): Promise<z.infer<T>> {
  try {
    return parse(schema, await sendChange(method, path, body));
  } catch (error) {
    told(error);
    throw error;
  }
}

export async function signOut(): Promise<void> {
  try {
    await sendChange("POST", "/auth/logout");
  } catch (error) {
    // It had ended already, which is what was asked for.
    if (!(error instanceof AdminError) || error.kind !== "signed_out") throw error;
  }
  csrfToken = null;
}

/** Where signing in starts: the console sends the browser on to Google. */
export const SIGN_IN_ADDRESS = "/api/auth/login";
