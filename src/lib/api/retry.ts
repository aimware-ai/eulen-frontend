/**
 * The client's retry rules (FRONTEND_TECH_STACK.md §4; `handling-errors`): which failures are worth
 * another attempt, and how long to wait before it. Every request the client sends follows them, and
 * work that keeps trying in the background (a dismissal, for one) spaces its later rounds with
 * `backgroundDelay`.
 */

/** Attempts per request: the first and two retries. */
export const ATTEMPTS = 3;

/** Each attempt's time limit, after which it is abandoned and counts as a `timeout`. */
export const ATTEMPT_TIMEOUT_MS = 15_000;

const BASE_DELAY_MS = 400;
const MAX_DELAY_MS = 5_000;

/** The longest a `Retry-After` may ask the client to wait before it stops retrying instead. */
export const MAX_RETRY_AFTER_MS = 30_000;

/**
 * Statuses that say "try again later" rather than "this request is wrong". `429` is retried only as
 * the bare rate limit (`rate_limited`, or no typed body): its other codes are a plan's window or an
 * allowance, which retrying cannot clear.
 */
const TRANSIENT_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const RETRYABLE_429_CODES = new Set(["rate_limited"]);
/** A `503` code that names configuration, not a passing outage. */
const NON_TRANSIENT_CODES = new Set(["billing_unavailable"]);

export function isTransientStatus(status: number, code: string | null): boolean {
  if (!TRANSIENT_STATUSES.has(status)) return false;
  if (code !== null && NON_TRANSIENT_CODES.has(code)) return false;
  if (status === 429) return code === null || RETRYABLE_429_CODES.has(code);
  return true;
}

/** Methods that are safe to send again: repeating them cannot do the work twice. */
const IDEMPOTENT_METHODS = new Set(["GET", "HEAD", "PUT", "DELETE"]);

/**
 * Whether a request may be sent again after a failure whose outcome is unknown. A `POST` or `PATCH`
 * is, only with an `Idempotency-Key`: the backend treats a repeated key as the same submission.
 */
export function isRepeatable(method: string, idempotencyKey: string | undefined): boolean {
  return IDEMPOTENT_METHODS.has(method) || idempotencyKey !== undefined;
}

/** Exponential backoff with full jitter: a random wait up to 400 ms, 800 ms, … capped at 5 s. */
export function retryDelay(retry: number, random: () => number = Math.random): number {
  return Math.round(random() * Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** retry));
}

/**
 * The wait a `Retry-After` header asks for, in milliseconds, or `null` when there is none or it
 * cannot be read. The backend sends seconds; an HTTP date is read too. Cross-origin responses
 * expose the header only once the backend lists it in `Access-Control-Expose-Headers`.
 */
export function retryAfterMs(header: string | null, now: number = Date.now()): number | null {
  if (header === null) return null;
  const trimmed = header.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed) * 1000;
  const date = Date.parse(trimmed);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}

/** Waits `ms`, or rejects with the abort reason as soon as `signal` aborts. */
export function wait(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(signal?.reason);
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

const BACKGROUND_BASE_MS = 5_000;
const BACKGROUND_MAX_MS = 5 * 60_000;

/** Further rounds of background work after the first, each a full request with its own attempts. */
export const BACKGROUND_ROUNDS = 6;

/**
 * The wait before background work's next round, after `failedRounds` rounds (from 0) failed: 5 s,
 * 10 s, 20 s, … capped at five minutes, so a short outage is ridden out without a tight loop.
 */
export function backgroundDelay(failedRounds: number): number {
  return Math.min(BACKGROUND_MAX_MS, BACKGROUND_BASE_MS * 2 ** failedRounds);
}
