import { ApiError } from "./errors";
import { wait } from "./retry";

/** The pause before asking again, doubling to `MAX_PAUSE_MS`. */
const FIRST_PAUSE_MS = 2_000;
const MAX_PAUSE_MS = 10_000;

/**
 * Whether a failure says that what was asked for is still being made, or is waiting its turn: our own
 * time limit passed, or the backend said `too_many_actions`, its answer both to a key it is still
 * answering and to a student with as many things running as may run at once, or `rate_limited`, which
 * it says of any request, before reading its key. All three end by themselves.
 */
export function isStillAtWork(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.kind === "timeout") return true;
  return (
    error.kind === "http" && (error.code === "too_many_actions" || error.code === "rate_limited")
  );
}

/**
 * Sends one request that the backend answers once per `Idempotency-Key`, and sends it again while
 * `stillAtWork`, until its answer is there. `send` uses the same key every time, so a repeat is
 * handed what the first one made and never pays for a second. Rejects with the last failure once it
 * means something else or `patienceMs` have passed, and with the abort reason when `signal` aborts.
 */
export async function untilAnswered<T>(
  send: () => Promise<T>,
  {
    patienceMs,
    stillAtWork = isStillAtWork,
    onWaiting,
    signal,
    now = () => Date.now(),
  }: {
    patienceMs: number;
    stillAtWork?: (error: unknown) => boolean;
    /** Told each time the answer was not ready yet. */
    onWaiting?: () => void;
    signal?: AbortSignal;
    now?: () => number;
  },
): Promise<T> {
  const started = now();
  let pause = FIRST_PAUSE_MS;
  for (;;) {
    try {
      return await send();
    } catch (error) {
      if (!stillAtWork(error) || now() - started >= patienceMs) throw error;
      onWaiting?.();
      const asked = error instanceof ApiError ? (error.retryAfterMs ?? 0) : 0;
      await wait(Math.max(pause, asked), signal);
      pause = Math.min(pause * 2, MAX_PAUSE_MS);
    }
  }
}
