import { ApiError } from "./errors";

/**
 * The `Idempotency-Key` for one thing a student asks for (a Council session, a deep research run), kept
 * across Try again only while the first attempt's outcome is unknown: then the server's replay of the
 * same key returns what the first made, never a second. Once the server has answered with a failure,
 * the key is spent (the backend stores its answer under it, a failed session included), so Try again
 * gets a new one and is a real second attempt. A different request (other words, another conversation,
 * other skills) always gets its own.
 */
export class RequestKey {
  #held: { request: string; key: string } | null = null;

  /** The key for `request` (any string naming what is asked, whole). */
  for(request: string): string {
    if (this.#held === null || this.#held.request !== request) {
      this.#held = { request, key: crypto.randomUUID() };
    }
    return this.#held.key;
  }

  /** The request succeeded: the next one is a new request. */
  done(): void {
    this.#held = null;
  }

  /**
   * The request failed: the key is kept only where no answer came back (no connection, a time limit),
   * or the server said the same key was still being worked on (`409`).
   */
  failed(error: unknown): void {
    if (error instanceof ApiError && error.kind === "http" && error.status !== 409)
      this.#held = null;
  }
}
