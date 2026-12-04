import { logger } from "../log/log";
import { ApiError } from "./errors";
import { retryAfterMs } from "./retry";

/**
 * The fetch-based server-sent events client (FRONTEND_TECH_STACK.md §4.2), for the backend's long-lived
 * streams: `EventSource` cannot send the bearer token, so this reads the stream with `fetch`, parses it
 * by the WHATWG event-stream rules, and keeps it open — reconnecting with `Last-Event-ID` after a drop,
 * a stall or the server closing it, with bounded backoff and jitter, and refreshing the token after a
 * `401`. Nothing here knows what a stream carries; each feature reads its own events.
 */

/** One dispatched event: its type (`message` where none was named), its data, and the stream's last id. */
export interface StreamEvent {
  event: string;
  data: string;
  /** The last event id the stream has set, which a reconnection resumes after; `null` before any. */
  lastEventId: string | null;
}

/**
 * Where a stream stands: `connecting` for the first time, `open` while it reads, `reconnecting` after a
 * drop (with the failure that caused it, when it was one), and `closed` when it stopped for a failure no
 * retry can clear (signed out, a refusal), which `error` then carries. A stream its owner closes reports
 * nothing more: the owner already knows.
 */
export type StreamStatus = "connecting" | "open" | "reconnecting" | "closed";

export interface EventStreamOptions {
  /** The path under the API origin, beginning `/v1/`. */
  path: string;
  onEvent(event: StreamEvent): void;
  onStatus?(status: StreamStatus, error: ApiError | null): void;
  /** The id to resume after, for a stream continuing one that was followed before. */
  lastEventId?: string | null;
  /**
   * Silence, keep-alive comments included, after which a connection is taken for dead and replaced.
   * Default three of the backend's 15-second keep-alive intervals (§4.2 item 6).
   */
  idleTimeoutMs?: number;
}

/**
 * Where one connection of a stream goes. A long-lived stream is always the same `GET`; a turn's stream
 * starts as the `POST` or `PATCH` that submits it, and each reconnection goes wherever its owner decides
 * (FRONTEND_TECH_STACK.md §4.2 item 3). `Last-Event-ID` is sent only with a `GET`: the routes that submit
 * ignore it.
 */
export interface StreamTarget {
  method: "GET" | "POST" | "PATCH";
  /** The path under the API origin, beginning `/v1/`. */
  path: string;
  /** A JSON body. */
  body?: unknown;
  /** Sent as `Idempotency-Key`: the same on every connection of one submission, never a new one. */
  idempotencyKey?: string;
}

/**
 * A turn's stream: the submission's `POST` or `PATCH`, followed to its terminal event across drops.
 * Nothing here knows the event kinds; the owner says which event ends the stream and where each
 * connection goes.
 */
export interface TurnStreamOptions {
  /**
   * Where the next connection goes, asked before each one. It may look something up first; a rejection
   * counts as a failed connection, retried after the backoff unless it is an `ApiError` no retry can
   * clear, which closes the stream with it.
   */
  target(): StreamTarget | Promise<StreamTarget>;
  onEvent(event: StreamEvent): void;
  /** As a long-lived stream's, and `closed` with no error once a terminal event has been delivered. */
  onStatus?(status: StreamStatus, error: ApiError | null): void;
  /** Whether `event` ends the stream: it is delivered, then the stream closes without reconnecting. */
  isTerminal(event: StreamEvent): boolean;
  idleTimeoutMs?: number;
}

export interface EventStream {
  /** Stops following, for good. Idempotent. */
  close(): void;
  /** The last event id seen, which the next connection resumes after. */
  readonly lastEventId: string | null;
}

export const DEFAULT_IDLE_TIMEOUT_MS = 45_000;
const BASE_RECONNECT_MS = 1_000;
const MAX_RECONNECT_MS = 30_000;

const log = logger("api", "stream");

// ------------------------------------------------------------------------------ the parser ---

export interface EventStreamParser {
  /** Feeds decoded text, split anywhere. */
  push(text: string): void;
}

/**
 * The WHATWG event-stream interpretation (HTML §9.2.6), chunk by chunk: lines end in CRLF, LF or CR
 * — including a CR that ends one chunk and an LF that starts the next — a line starting with a colon is
 * a comment, `field: value` loses one leading space, `data` lines join with LF, `id` sets the last
 * event id unless it contains NUL, `retry` with only digits sets the reconnection time, unknown fields
 * are ignored, and an empty line dispatches the event if it has data. What has not been dispatched when
 * the stream ends is discarded, as the standard requires.
 *
 * The last event id outlives each event and each connection, as the standard's does: it starts from
 * `lastEventId` (the one a reconnection resumes after), and every empty line reports it through
 * `onLastEventId`, an id-only block included, so a resumed connection whose first event names no id
 * keeps the resume point it had.
 */
export function createEventStreamParser(handlers: {
  onEvent(event: StreamEvent): void;
  onComment?(): void;
  onRetry?(milliseconds: number): void;
  onLastEventId?(lastEventId: string | null): void;
  lastEventId?: string | null;
}): EventStreamParser {
  let buffer = "";
  let pendingCR = false;
  let data = "";
  let type = "";
  let lastEventId = handlers.lastEventId ?? "";

  function line(text: string) {
    if (text === "") {
      handlers.onLastEventId?.(lastEventId === "" ? null : lastEventId);
      if (data !== "") {
        handlers.onEvent({
          event: type === "" ? "message" : type,
          data: data.endsWith("\n") ? data.slice(0, -1) : data,
          lastEventId: lastEventId === "" ? null : lastEventId,
        });
      }
      data = "";
      type = "";
      return;
    }
    if (text.startsWith(":")) {
      handlers.onComment?.();
      return;
    }
    const colon = text.indexOf(":");
    const field = colon === -1 ? text : text.slice(0, colon);
    let value = colon === -1 ? "" : text.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    switch (field) {
      case "event":
        type = value;
        break;
      case "data":
        data += `${value}\n`;
        break;
      case "id":
        if (!value.includes("\0")) lastEventId = value;
        break;
      case "retry":
        if (/^\d+$/.test(value)) handlers.onRetry?.(Number(value));
        break;
      default:
        break;
    }
  }

  return {
    push(text) {
      for (const character of text) {
        if (pendingCR) {
          pendingCR = false;
          if (character === "\n") continue;
        }
        if (character === "\r") {
          line(buffer);
          buffer = "";
          pendingCR = true;
        } else if (character === "\n") {
          line(buffer);
          buffer = "";
        } else {
          buffer += character;
        }
      }
    },
  };
}

// ----------------------------------------------------------------------------- following ---

/** What the API client hands a stream: where the API is, how to authenticate, how to read a refusal. */
export interface StreamTransport {
  /** The API origin, without a trailing slash. */
  origin: string;
  /** The sign-in layer's token source (`client.ts`'s `AccessTokenSource`). */
  tokens: {
    getAccessToken(): Promise<string | null>;
    refreshAccessToken(): Promise<string | null>;
  };
  headers(token: string): Record<string, string>;
  failure(response: Response): Promise<ApiError>;
}

/** The wait before reconnecting after `failures` failed connections in a row (from 0), full jitter. */
export function reconnectDelay(
  failures: number,
  base = BASE_RECONNECT_MS,
  random: () => number = Math.random,
): number {
  return Math.round(random() * Math.min(MAX_RECONNECT_MS, base * 2 ** failures));
}

/** Waits `ms`, or less if the device comes back online, or until `signal` aborts. */
function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      globalThis.removeEventListener?.("online", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener("abort", done, { once: true });
    globalThis.addEventListener?.("online", done, { once: true });
  });
}

/** What `followEventStream` follows: a long-lived stream's options, or a turn's. */
export interface FollowOptions {
  target(): StreamTarget | Promise<StreamTarget>;
  onEvent(event: StreamEvent): void;
  onStatus?(status: StreamStatus, error: ApiError | null): void;
  isTerminal?(event: StreamEvent): boolean;
  lastEventId?: string | null;
  idleTimeoutMs?: number;
}

/**
 * Follows one stream until `close`, or until an event `isTerminal` names. Every connection sends the
 * bearer token and, to a `GET` once the stream has set one, `Last-Event-ID`; the stream is replaced
 * when it drops, stalls past `idleTimeoutMs` or is ended by the server, after `reconnectDelay` (or the
 * server's `retry:`, or its `Retry-After`). A `401` gets one forced token refresh and an immediate
 * reconnect, never a loop; a refusal no retry can clear — signed out, or a non-transient status —
 * closes it with that error.
 */
export function followEventStream(options: FollowOptions, transport: StreamTransport): EventStream {
  const stopped = new AbortController();
  const idleTimeout = options.idleTimeoutMs ?? DEFAULT_IDLE_TIMEOUT_MS;
  let lastEventId = options.lastEventId ?? null;
  let base = BASE_RECONNECT_MS;
  let failures = 0;
  let closedWith: ApiError | null = null;
  /** A terminal event was delivered: the stream is finished, not dropped. */
  let finished = false;
  /** The path of the latest connection, for the log. */
  let path = "";

  const status = (next: Exclude<StreamStatus, "closed">, error: ApiError | null = null) => {
    if (!stopped.signal.aborted) options.onStatus?.(next, error);
  };

  /** One connection, read to its end. Resolves with how long to wait before the next, or `null` to stop. */
  async function connect(
    target: StreamTarget,
    token: string,
    refreshed: boolean,
  ): Promise<number | "refresh" | null> {
    const connection = new AbortController();
    const forward = () => connection.abort();
    stopped.signal.addEventListener("abort", forward, { once: true });
    let idle: ReturnType<typeof setTimeout> | undefined;
    let stalled = false;
    const alive = () => {
      clearTimeout(idle);
      idle = setTimeout(() => {
        stalled = true;
        connection.abort();
      }, idleTimeout);
    };
    try {
      const headers = transport.headers(token);
      if (target.method === "GET" && lastEventId !== null) headers["Last-Event-ID"] = lastEventId;
      if (target.body !== undefined) headers["Content-Type"] = "application/json";
      if (target.idempotencyKey !== undefined) headers["Idempotency-Key"] = target.idempotencyKey;
      alive();
      const response = await fetch(`${transport.origin}${target.path}`, {
        method: target.method,
        headers,
        ...(target.body === undefined ? {} : { body: JSON.stringify(target.body) }),
        credentials: "omit",
        cache: "no-store",
        signal: connection.signal,
      });
      if (response.status === 401) {
        if (refreshed) {
          closedWith = new ApiError("The session is no longer valid", {
            kind: "signed_out",
            status: 401,
            correlationId: response.headers.get("X-Correlation-ID"),
            retryable: false,
          });
          return null;
        }
        return "refresh";
      }
      if (!response.ok) {
        const error = await transport.failure(response);
        if (!error.retryable) {
          closedWith = error;
          return null;
        }
        status("reconnecting", error);
        return (
          retryAfterMs(response.headers.get("Retry-After")) ?? reconnectDelay(failures++, base)
        );
      }
      if (!(response.headers.get("Content-Type") ?? "").includes("text/event-stream")) {
        closedWith = new ApiError("The server did not answer with an event stream", {
          kind: "invalid_response",
          status: response.status,
          correlationId: response.headers.get("X-Correlation-ID"),
          retryable: false,
        });
        return null;
      }
      const body = response.body;
      if (body === null) return reconnectDelay(failures++, base);

      status("open");
      // The backoff resets only once the stream has said something — an event or a keep-alive. A
      // server or proxy that accepts the stream and drops it at once (the backend cannot reach its
      // broker, say) is a failure like any other, not a fresh start that reconnects at once forever.
      const heard = () => {
        failures = 0;
      };
      const parser = createEventStreamParser({
        lastEventId,
        onEvent: (event) => {
          heard();
          // An owner that closed the stream hears nothing more, even from a read already under way, and
          // nothing follows a terminal event.
          if (stopped.signal.aborted || finished) return;
          options.onEvent(event);
          if (options.isTerminal?.(event) === true) {
            finished = true;
            connection.abort();
          }
        },
        onComment: heard,
        onLastEventId: (id) => {
          lastEventId = id;
        },
        onRetry: (milliseconds) => {
          base = milliseconds;
        },
      });
      const reader = body.getReader();
      // Cancelling the reader is what ends a read in progress: a body whose connection has stalled
      // does not always error when its request is aborted, and waiting on it would hold the stream.
      const cancel = () => {
        reader.cancel().catch(() => undefined);
      };
      connection.signal.addEventListener("abort", cancel, { once: true });
      const decoder = new TextDecoder();
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          alive();
          parser.push(decoder.decode(value, { stream: true }));
        }
      } finally {
        connection.signal.removeEventListener("abort", cancel);
        reader.releaseLock();
      }
      if (stopped.signal.aborted || finished) return null;
      if (stalled) {
        status(
          "reconnecting",
          new ApiError("The stream went silent", { kind: "timeout", retryable: true }),
        );
        return reconnectDelay(failures++, base);
      }
      // The server ended the stream: a long-lived channel is reopened on the client's own terms.
      status("reconnecting");
      return reconnectDelay(failures++, base);
    } catch (error) {
      if (stopped.signal.aborted || finished) return null;
      const dropped = new ApiError(
        stalled ? "The stream went silent" : "The stream could not reach the server",
        { kind: stalled ? "timeout" : "network", retryable: true, cause: error },
      );
      status("reconnecting", dropped);
      return reconnectDelay(failures++, base);
    } finally {
      clearTimeout(idle);
      stopped.signal.removeEventListener("abort", forward);
      // Whatever ends a connection releases it: a body left unread (a refusal, a page that is not a
      // stream) would otherwise hold its socket until it is collected.
      connection.abort();
    }
  }

  async function follow() {
    status("connecting");
    let refreshed = false;
    while (!stopped.signal.aborted) {
      let token: string | null;
      try {
        token = refreshed
          ? await transport.tokens.refreshAccessToken()
          : await transport.tokens.getAccessToken();
      } catch (error) {
        // The sign-in server could not be reached for a token: the session stands, so this is a drop
        // like any other. A forced refresh that could not happen is tried again on the next round.
        if (stopped.signal.aborted) break;
        status(
          "reconnecting",
          error instanceof ApiError
            ? error
            : new ApiError("A token could not be obtained", {
                kind: "network",
                retryable: true,
                cause: error,
              }),
        );
        await pause(reconnectDelay(failures++, base), stopped.signal);
        continue;
      }
      if (stopped.signal.aborted) break;
      if (token === null) {
        closedWith = new ApiError("There is no signed-in session", {
          kind: "signed_out",
          retryable: false,
        });
        break;
      }
      let target: StreamTarget;
      try {
        target = await options.target();
      } catch (error) {
        if (stopped.signal.aborted) break;
        if (error instanceof ApiError && !error.retryable) {
          closedWith = error;
          break;
        }
        status(
          "reconnecting",
          error instanceof ApiError
            ? error
            : new ApiError("The stream's next connection could not be decided", {
                kind: "network",
                retryable: true,
                cause: error,
              }),
        );
        await pause(reconnectDelay(failures++, base), stopped.signal);
        continue;
      }
      if (stopped.signal.aborted) break;
      path = target.path;
      const next = await connect(target, token, refreshed);
      if (next === null) break;
      if (next === "refresh") {
        refreshed = true;
        continue;
      }
      refreshed = false;
      log.debug("Reconnecting {path} in {delay} ms", { path, delay: next });
      await pause(next, stopped.signal);
    }
    if (closedWith !== null) {
      log.warn("The stream {path} stopped: {kind} {status} {code}, reference {correlationId}", {
        path,
        kind: closedWith.kind,
        status: closedWith.status,
        code: closedWith.code,
        correlationId: closedWith.correlationId,
      });
    }
  }

  async function run() {
    try {
      await follow();
    } catch (error) {
      // The token source failed in a way it does not promise to: nothing a retry here can mend.
      closedWith = new ApiError("The stream could not be followed", {
        kind: "signed_out",
        retryable: false,
        cause: error,
      });
    }
    // An owner that closed the stream already knows; only a stop it did not ask for is reported.
    const ownerClosed = stopped.signal.aborted && closedWith === null;
    stopped.abort();
    if (!ownerClosed) options.onStatus?.("closed", closedWith);
  }

  void run();

  return {
    close() {
      stopped.abort();
    },
    get lastEventId() {
      return lastEventId;
    },
  };
}
