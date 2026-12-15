import { lazySchema, z } from "./zod";
import type { Locale } from "../i18n/locales";

/**
 * The backend's typed failure, `{ "error": { "code", "message", "details" } }` (`eulen-backend`
 * `eulen/accounts/errors.py`, `ErrorResponse`; FRONTEND_TECH_STACK.md §4.3). `code` is stable and is
 * what a caller branches on; the set grows, so a caller keeps a default branch. `message` is copy
 * already in the account's language, or `null` where the backend deliberately has none.
 */
export const errorEnvelopeSchema = lazySchema(() =>
  z.object({
    error: z.object({
      code: z.string(),
      message: z.string().nullable(),
      details: z.record(z.string(), z.unknown()).nullable().optional(),
    }),
  }),
);

/**
 * What went wrong, in the terms a caller acts on:
 * - `http`: the backend answered with a failure status. `code` is its typed code, or `null` where the
 *   body was not the envelope (a validation `422`, a proxy's `502`).
 * - `network`: no answer arrived (offline, DNS, a dropped connection, a refused CORS request).
 * - `timeout`: an attempt took longer than its time limit.
 * - `invalid_response`: a success status whose body does not match the expected schema.
 * - `signed_out`: there is no session, or it ended when it was refreshed after a `401`.
 */
export type ApiErrorKind = "http" | "network" | "timeout" | "invalid_response" | "signed_out";

interface ApiErrorFields {
  kind: ApiErrorKind;
  status?: number | null;
  code?: string | null;
  serverMessage?: string | null;
  serverMessageLanguage?: Locale | null;
  details?: Record<string, unknown> | null;
  correlationId?: string | null;
  retryAfterMs?: number | null;
  retryable: boolean;
  cause?: unknown;
}

/** A failed request, after the client's own retries. A caller's abort is never one of these. */
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  /** The HTTP status, where the backend answered. */
  readonly status: number | null;
  /** The backend's stable error code, where its body was the typed envelope. */
  readonly code: string | null;
  /** The backend's own copy for this failure, in the account's language, or `null`. */
  readonly serverMessage: string | null;
  /**
   * The language `serverMessage` is written in, as the backend states it (`Content-Language`):
   * the account's, or the request's `Accept-Language` before the account is known, so it can differ
   * from the interface's. `null` when there is no message, or the response did not name one language.
   */
  readonly serverMessageLanguage: Locale | null;
  readonly details: Record<string, unknown> | null;
  /**
   * The `X-Correlation-ID` of the failing response: the reference a failure state may show as a
   * copyable ID (CLAUDE.md §4.3), and what leads to the backend's log lines for this request.
   */
  readonly correlationId: string | null;
  /**
   * How long the backend asked to wait before trying again (its `Retry-After`), or `null` where it did
   * not say. A rate-limited request has no message or details: this header is all it carries
   * (`eulen-backend` `errors.rate_limited`).
   */
  readonly retryAfterMs: number | null;
  /** Whether trying the same request again later can succeed (`isRetryable`). */
  readonly retryable: boolean;

  constructor(message: string, fields: ApiErrorFields) {
    super(message, fields.cause === undefined ? undefined : { cause: fields.cause });
    this.name = "ApiError";
    this.kind = fields.kind;
    this.status = fields.status ?? null;
    this.code = fields.code ?? null;
    this.serverMessage = fields.serverMessage ?? null;
    this.serverMessageLanguage = fields.serverMessageLanguage ?? null;
    this.details = fields.details ?? null;
    this.correlationId = fields.correlationId ?? null;
    this.retryAfterMs = fields.retryAfterMs ?? null;
    this.retryable = fields.retryable;
  }
}

/** Whether `error` is a failure that the same request may get past later. */
export function isRetryable(error: unknown): boolean {
  return error instanceof ApiError && error.retryable;
}

/**
 * Whether `error` is the rejection an aborted request settles with: the `AbortError` an
 * `AbortController` gives by default. Read by name, since a `DOMException` from another realm (an
 * iframe, a test environment) is not an instance of this one's.
 */
export function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" && error !== null && "name" in error && error.name === "AbortError"
  );
}

/**
 * The one interface language a `Content-Language` header names, or `null` when it names none, more
 * than one, or one the interface does not have. The backend names the language of the text it
 * resolved (`eulen-backend` `eulen/accounts/content_language.py`), and every error message is
 * whole in one language.
 */
export function contentLanguage(header: string | null): Locale | null {
  if (header === null) return null;
  const named = header
    .split(",")
    .map((tag) => tag.trim().toLowerCase())
    .filter((tag) => tag !== "");
  if (named.length !== 1) return null;
  const [tag] = named;
  if (tag === "en" || tag === "ar") return tag;
  return null;
}
