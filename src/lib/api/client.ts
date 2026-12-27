import type { z } from "./zod";
import { logger } from "../log/log";
import { ApiError, contentLanguage, errorEnvelopeSchema } from "./errors";
import {
  ATTEMPTS,
  ATTEMPT_TIMEOUT_MS,
  MAX_RETRY_AFTER_MS,
  isRepeatable,
  isTransientStatus,
  retryAfterMs,
  retryDelay,
  wait,
} from "./retry";
import {
  type EventStream,
  type EventStreamOptions,
  followEventStream,
  type StreamTarget,
  type StreamTransport,
  type TurnStreamOptions,
} from "./sse";

/**
 * Where the client gets the bearer token from: the sign-in layer (`src/lib/auth`, FRONTEND_TECH_STACK.md
 * §3.15) implements it. The client asks for a token on every request and never keeps one.
 */
export interface AccessTokenSource {
  /** A current access token, refreshed first if it is about to expire; `null` when signed out. */
  getAccessToken(): Promise<string | null>;
  /**
   * A new access token after the backend refused the current one (`401`), or `null` when the session
   * could not be refreshed. On `null` the sign-in layer moves to the signed-out state itself.
   */
  refreshAccessToken(): Promise<string | null>;
}

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface RequestOptions<Schema extends z.ZodType> {
  method: HttpMethod;
  /** The path under the API origin, beginning `/v1/`. */
  path: string;
  /** A JSON body. */
  body?: unknown;
  /**
   * Validates the response body. A `204` has no body, so its schema accepts `undefined`
   * (`z.undefined()`). Components never see a response this has not parsed (§2.1 rule 5).
   */
  schema: Schema;
  /**
   * Sent as `Idempotency-Key`, and kept the same on every retry, so a repeated `POST` or `PATCH` is
   * the same submission rather than a second one (§4.2). Required for a `POST` or `PATCH` to be
   * retried after a failure whose outcome is unknown.
   */
  idempotencyKey?: string;
  /**
   * A security check's single-use token, sent as `X-Turnstile-Token` (eulen-backend
   * `security/turnstile.py`): the proof the backend asks for (`captcha_required`) before it creates an
   * account from a connection it is wary of. Sent only when given.
   */
  turnstileToken?: string;
  /**
   * Sent as `If-Match`: the version of the resource this write was made against, which the backend
   * refuses with `409 version_conflict` once another write has moved past it (eulen-backend
   * `writer_router.py`, a Writer document's `version`). Kept the same on every retry.
   */
  ifMatch?: string;
  /**
   * How long one attempt may take, where `ATTEMPT_TIMEOUT_MS` is too short: an answer that is written
   * while the student waits and kept nowhere, so a request given up on is an answer lost.
   */
  timeoutMs?: number;
  /**
   * The app sends this on its own (being active, the page last read), not because the person did
   * something: `onRefused` is told so, and nobody is shown a refusal of what they never asked for.
   */
  automatic?: boolean;
  /** Cancels the request and any wait before a retry. The returned promise rejects with its reason. */
  signal?: AbortSignal;
}

export interface BytesOptions {
  /** The path under the API origin, beginning `/v1/`. */
  path: string;
  /** What the caller can read, sent as `Accept`. */
  accept: string;
  signal?: AbortSignal;
}

export interface UploadOptions<Schema extends z.ZodType> {
  method: "PUT" | "POST";
  /** The path under the API origin, beginning `/v1/`. */
  path: string;
  /** The bytes, sent as they are, with their own type as `Content-Type`. */
  body: Blob;
  /** Validates the JSON answer, as `request`'s does. */
  schema: Schema;
  /**
   * How much of the body has been sent, after each step the browser reports. Starts again from zero
   * when a failed attempt is retried.
   */
  onProgress?: (sent: number, total: number) => void;
  /** As `request`'s. Required for a `POST` to be retried. */
  idempotencyKey?: string;
  signal?: AbortSignal;
}

/**
 * A `PUT` of a file straight to object storage, at an address `eulen-backend` signed for it
 * (`AttachmentResponse.upload`, 19-workspace-architecture.md §9.2). Not the API: another origin.
 */
export interface StorageUploadOptions {
  /** The presigned address, used exactly as given. */
  url: string;
  /**
   * The headers the signature was computed over (`upload.headers`), sent exactly and alone. The body's
   * length is the browser's to send, and must be the size the backend was told.
   */
  headers: Readonly<Record<string, string>>;
  body: Blob;
  /** As `UploadOptions.onProgress`. */
  onProgress?: (sent: number, total: number) => void;
  signal?: AbortSignal;
}

/** How a whole file is read from object storage (`readFileFromStorage`). */
export interface StorageReadOptions {
  /** How much has arrived, and the whole size where the storage declared it. */
  onProgress?: (received: number, total: number | null) => void;
  signal?: AbortSignal;
}

/** One page of a list, and where the next one starts (an opaque cursor), or `null` on the last. */
export interface Page<T> {
  body: T;
  nextCursor: string | null;
}

export interface ApiClient {
  /**
   * Sends one request and resolves with its parsed body, after retrying transient failures by the
   * rules in `retry.ts`; otherwise rejects with an `ApiError`, or with the abort reason.
   */
  request<Schema extends z.ZodType>(options: RequestOptions<Schema>): Promise<z.output<Schema>>;
  /**
   * `request` for one page of a list the backend pages by header (`eulen/services/pagination.py`):
   * resolves with the parsed body and the opaque cursor of the next page from `X-Next-Cursor`, or
   * `null` on the last page.
   */
  requestPage<Schema extends z.ZodType>(
    options: RequestOptions<Schema>,
  ): Promise<Page<z.output<Schema>>>;
  /**
   * `GET`s bytes — a profile picture — under the same rules as `request`: the bearer token, the
   * retries, the error envelope. Resolves with the body as a `Blob` of the type the server named.
   */
  requestBytes(options: BytesOptions): Promise<Blob>;
  /**
   * Sends a file as the request body and resolves with the parsed answer, reporting progress as it
   * goes, under `request`'s rules. A slow link is not a failure: an attempt is abandoned only after
   * `ATTEMPT_TIMEOUT_MS` without any progress.
   */
  upload<Schema extends z.ZodType>(options: UploadOptions<Schema>): Promise<z.output<Schema>>;
  /**
   * `PUT`s a file to object storage at a presigned address: no bearer token, no other header than the
   * signed ones, never cookies. Repeating it stores the same bytes under the same key, so a transient
   * failure is retried by the same rules as a request; a refusal (an expired or mismatched signature)
   * is not.
   */
  putToStorage(options: StorageUploadOptions): Promise<void>;
  /**
   * `GET`s bytes from object storage at a presigned read address (a page picture, a ready attachment):
   * no bearer token, never cookies, retried as a `GET` is.
   */
  readFromStorage(url: string, signal?: AbortSignal): Promise<Blob>;
  /**
   * `GET`s a whole file from object storage at a presigned read address (a document the reader opens),
   * telling its progress as it arrives; an attempt ends when nothing has arrived for
   * `ATTEMPT_TIMEOUT_MS`, not after a fixed time. Retried as a `GET` is; an expired address (`403`) is
   * not retried, so the caller asks the backend for a fresh one.
   */
  readFileFromStorage(url: string, options?: StorageReadOptions): Promise<Blob>;
  /**
   * Opens a long-lived server-sent event stream and keeps it open, reconnecting with `Last-Event-ID`
   * until it is closed (`sse.ts`, FRONTEND_TECH_STACK.md §4.2).
   */
  stream(options: EventStreamOptions): EventStream;
  /**
   * Submits a turn — a send, an edit or a regeneration, whose answer is the response's event stream —
   * and follows it to its terminal event across drops, each connection going where `target` says
   * (`sse.ts`, FRONTEND_TECH_STACK.md §4.2).
   */
  turnStream(options: TurnStreamOptions): EventStream;
}

export interface ApiClientOptions {
  /** The backend's origin, e.g. `https://api.eulen.ai`. */
  baseUrl: string;
  tokens: AccessTokenSource;
  /** The interface language, sent as `Accept-Language` (§4.3). */
  language: () => string;
  /**
   * This device's signal, sent as `X-Device-Signal` with `request`s for as long as it gives one: how the
   * backend counts the accounts opened on one device (eulen-backend `security/abuse.py`).
   */
  deviceSignal?: () => Promise<string | null>;
  /**
   * Told of every refusal the backend gives a request or a stream, as well as its caller: for one that is
   * about the account rather than the request (`features/consent`).
   */
  onRefused?: (error: ApiError, automatic: boolean) => void;
}

const log = logger("api");

/**
 * One answer from the backend, read whole, whichever transport carried it: `fetch` for requests,
 * `XMLHttpRequest` for an upload — the one browser API that reports upload progress.
 */
interface Answer {
  status: number;
  header(name: string): string | null;
  text(): string;
  blob(): Blob;
}

function failure(answer: Answer): ApiError {
  const correlationId = answer.header("X-Correlation-ID");
  let envelope: z.output<ReturnType<typeof errorEnvelopeSchema>>["error"] | null = null;
  try {
    const parsed = errorEnvelopeSchema().safeParse(JSON.parse(answer.text()));
    envelope = parsed.success ? parsed.data.error : null;
  } catch {
    // Not JSON: a proxy's page, or an empty body. The status is what remains to go on.
  }
  const code = envelope?.code ?? null;
  return new ApiError(`The server answered ${answer.status}`, {
    kind: "http",
    status: answer.status,
    code,
    serverMessage: envelope?.message ?? null,
    // The backend names the language of the message it wrote, which may not be the interface's.
    serverMessageLanguage: envelope?.message
      ? contentLanguage(answer.header("Content-Language"))
      : null,
    details: envelope?.details ?? null,
    correlationId,
    retryAfterMs: retryAfterMs(answer.header("Retry-After")),
    retryable: isTransientStatus(answer.status, code),
  });
}

function parser<Schema extends z.ZodType>(schema: Schema) {
  return (answer: Answer): z.output<Schema> => {
    let body: unknown;
    try {
      const text = answer.text();
      body = text === "" ? undefined : JSON.parse(text);
    } catch (error) {
      throw new ApiError("The server's answer could not be read", {
        kind: "invalid_response",
        status: answer.status,
        correlationId: answer.header("X-Correlation-ID"),
        retryable: false,
        cause: error,
      });
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError("The server's answer was not in the expected shape", {
        kind: "invalid_response",
        status: answer.status,
        correlationId: answer.header("X-Correlation-ID"),
        retryable: false,
        cause: parsed.error,
      });
    }
    return parsed.data;
  };
}

/** What a transport failure becomes: the caller's abort as it is, else a timeout or a network error. */
function transportFailure(
  error: unknown,
  signal: AbortSignal | undefined,
  timedOut: boolean,
): unknown {
  if (signal?.aborted) return signal.reason;
  if (timedOut) {
    return new ApiError("The request took too long", {
      kind: "timeout",
      retryable: true,
      cause: error,
    });
  }
  return new ApiError("The request could not reach the server", {
    kind: "network",
    retryable: true,
    cause: error,
  });
}

/**
 * One `fetch`, read whole, aborted by the caller's signal or by the attempt's time limit — which
 * covers the body too: a server that sends its headers and then stalls is as stuck as one that
 * never answers.
 */
async function fetchOnce(
  url: string,
  init: RequestInit,
  signal: AbortSignal | undefined,
  timeoutMs: number = ATTEMPT_TIMEOUT_MS,
): Promise<Answer> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const forward = () => controller.abort(signal?.reason);
  signal?.addEventListener("abort", forward, { once: true });
  try {
    const response = await fetch(url, {
      ...init,
      credentials: "omit",
      signal: controller.signal,
    });
    const body = await response.arrayBuffer();
    const type = response.headers.get("Content-Type") ?? "";
    return {
      status: response.status,
      header: (name) => response.headers.get(name),
      text: () => new TextDecoder().decode(body),
      blob: () => new Blob([body], { type }),
    };
  } catch (error) {
    throw transportFailure(error, signal, timedOut);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forward);
  }
}

/**
 * One `fetch` of a file, its body read as it arrives so its progress can be told, abandoned after a
 * stall rather than after a fixed time: a 25 MB file on a slow connection takes longer than one attempt's
 * limit, and is still arriving.
 */
async function fetchFile(
  url: string,
  onProgress: ((received: number, total: number | null) => void) | undefined,
  signal: AbortSignal | undefined,
): Promise<Answer> {
  const controller = new AbortController();
  let timedOut = false;
  let stall: ReturnType<typeof setTimeout> | undefined;
  const restartStall = () => {
    clearTimeout(stall);
    stall = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, ATTEMPT_TIMEOUT_MS);
  };
  const forward = () => controller.abort(signal?.reason);
  signal?.addEventListener("abort", forward, { once: true });
  restartStall();
  try {
    const response = await fetch(url, {
      method: "GET",
      credentials: "omit",
      signal: controller.signal,
    });
    const type = response.headers.get("Content-Type") ?? "";
    const declared = Number(response.headers.get("Content-Length"));
    const total = Number.isFinite(declared) && declared > 0 ? declared : null;
    const parts: BlobPart[] = [];
    let received = 0;
    if (response.body !== null) {
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        restartStall();
        parts.push(value);
        received += value.byteLength;
        if (response.ok) onProgress?.(received, total);
      }
    }
    const body = new Blob(parts, { type });
    return {
      status: response.status,
      header: (name) => response.headers.get(name),
      text: () => "",
      blob: () => body,
    };
  } catch (error) {
    throw transportFailure(error, signal, timedOut);
  } finally {
    clearTimeout(stall);
    signal?.removeEventListener("abort", forward);
  }
}

/** One `XMLHttpRequest` carrying a file, reporting its progress, abandoned after a stall. */
function sendFile(
  url: string,
  method: string,
  headers: Record<string, string>,
  body: Blob,
  onProgress: ((sent: number, total: number) => void) | undefined,
  signal: AbortSignal | undefined,
): Promise<Answer> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const xhr = new XMLHttpRequest();
    let timedOut = false;
    let stall: ReturnType<typeof setTimeout> | undefined;
    const restartStall = () => {
      clearTimeout(stall);
      stall = setTimeout(() => {
        timedOut = true;
        xhr.abort();
      }, ATTEMPT_TIMEOUT_MS);
    };
    const onAbort = () => xhr.abort();
    const finish = () => {
      clearTimeout(stall);
      signal?.removeEventListener("abort", onAbort);
    };
    xhr.open(method, url);
    xhr.withCredentials = false;
    xhr.responseType = "text";
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
    xhr.upload.addEventListener("progress", (event) => {
      restartStall();
      onProgress?.(event.loaded, event.lengthComputable ? event.total : body.size);
    });
    xhr.addEventListener("progress", restartStall);
    xhr.addEventListener("load", () => {
      finish();
      const text = typeof xhr.response === "string" ? xhr.response : "";
      resolve({
        status: xhr.status,
        header: (name) => xhr.getResponseHeader(name),
        text: () => text,
        blob: () => new Blob([text]),
      });
    });
    const fail = (cause: string) => () => {
      finish();
      reject(transportFailure(new Error(cause), signal, timedOut));
    };
    xhr.addEventListener("error", fail("network"));
    xhr.addEventListener("abort", fail("abort"));
    xhr.addEventListener("timeout", fail("timeout"));
    signal?.addEventListener("abort", onAbort, { once: true });
    restartStall();
    onProgress?.(0, body.size);
    xhr.send(body);
  });
}

/**
 * The retry rules of `attempt`, for storage: no token to ask for or refresh, and the storage's own
 * error body (XML) read only for its status.
 */
async function storageAttempt<T>(
  describe: { method: HttpMethod; url: URL },
  signal: AbortSignal | undefined,
  send: () => Promise<Answer>,
  read: (answer: Answer) => T,
): Promise<T> {
  let attempts = 0;
  for (;;) {
    if (signal?.aborted) throw signal.reason;
    let error: ApiError;
    try {
      const answer = await send();
      if (answer.status >= 200 && answer.status < 300) return read(answer);
      error = new ApiError(`The storage answered ${answer.status}`, {
        kind: "http",
        status: answer.status,
        retryable: isTransientStatus(answer.status, null),
      });
    } catch (caught) {
      if (!(caught instanceof ApiError)) throw caught;
      error = caught;
    }
    attempts += 1;
    if (!error.retryable || attempts >= ATTEMPTS) {
      // The address is signed: only its origin and path are logged, never the signature.
      log.warn(
        "Storage {method} {origin}{path} failed after {attempts} attempt(s): {kind} {status}",
        {
          method: describe.method,
          origin: describe.url.origin,
          path: describe.url.pathname,
          kind: error.kind,
          status: error.status,
          attempts,
        },
      );
      throw error;
    }
    await wait(retryDelay(attempts - 1), signal);
  }
}

function putToStorage(options: StorageUploadOptions): Promise<void> {
  const url = new URL(options.url);
  return storageAttempt(
    { method: "PUT", url },
    options.signal,
    () =>
      sendFile(
        options.url,
        "PUT",
        { ...options.headers },
        options.body,
        options.onProgress,
        options.signal,
      ),
    () => undefined,
  );
}

function readFromStorage(address: string, signal?: AbortSignal): Promise<Blob> {
  const url = new URL(address);
  return storageAttempt(
    { method: "GET", url },
    signal,
    () => fetchOnce(address, { method: "GET" }, signal),
    (answer) => answer.blob(),
  );
}

function readFileFromStorage(address: string, options: StorageReadOptions = {}): Promise<Blob> {
  const url = new URL(address);
  return storageAttempt(
    { method: "GET", url },
    options.signal,
    () => fetchFile(address, options.onProgress, options.signal),
    (answer) => answer.blob(),
  );
}

interface Attempted {
  method: HttpMethod;
  path: string;
  idempotencyKey?: string | undefined;
  automatic?: boolean | undefined;
  signal?: AbortSignal | undefined;
}

/**
 * The fetch-based client for `eulen-backend` (FRONTEND_TECH_STACK.md §4): a bearer token from the
 * sign-in layer on every request, `Accept-Language` from the interface, only headers the backend's CORS
 * allows (`Authorization`, `Content-Type`, `Idempotency-Key`, `If-Match` when a write names the version
 * it was made against, `Last-Event-ID`, `X-Turnstile-Token` when a security check's token is given,
 * `X-Device-Signal` while the device gives one, plus safelisted ones),
 * responses parsed with Zod, the backend's error envelope read into `ApiError` with its
 * `X-Correlation-ID`, and bounded retries with backoff and a time limit per attempt. Never cookies
 * (`credentials: "omit"`).
 */
export function createApiClient({
  baseUrl,
  tokens,
  language,
  deviceSignal,
  onRefused,
}: ApiClientOptions): ApiClient {
  const origin = baseUrl.replace(/\/+$/, "");

  function headersFor(token: string, accept: string): Record<string, string> {
    return {
      Accept: accept,
      "Accept-Language": language(),
      Authorization: `Bearer ${token}`,
    };
  }

  /**
   * The rules every request follows, whatever it carries (`retry.ts`; §3.15 for the token): a token
   * asked for afresh, one forced refresh after a `401`, bounded retries of what may pass, and a log
   * line with the correlation id when it gives up.
   */
  async function attempt<T>(
    options: Attempted,
    send: (token: string) => Promise<Answer>,
    read: (answer: Answer) => T,
  ): Promise<T> {
    const repeatable = isRepeatable(options.method, options.idempotencyKey);
    let token = await tokens.getAccessToken();
    let refreshed = false;
    let attempts = 0;

    for (;;) {
      if (options.signal?.aborted) throw options.signal.reason;
      if (token === null) {
        throw new ApiError("There is no signed-in session", {
          kind: "signed_out",
          retryable: false,
        });
      }

      let error: ApiError;
      let retryAfter: number | null = null;
      try {
        const answer = await send(token);
        if (answer.status === 401) {
          if (!refreshed) {
            // One forced refresh, then one more try; never a loop on an authentication failure
            // (FRONTEND_TECH_STACK.md §3.15). The refresh is not one of the attempts.
            refreshed = true;
            token = await tokens.refreshAccessToken();
            continue;
          }
          throw new ApiError("The session is no longer valid", {
            kind: "signed_out",
            status: 401,
            correlationId: answer.header("X-Correlation-ID"),
            retryable: false,
          });
        }
        if (answer.status >= 200 && answer.status < 300) return read(answer);
        error = failure(answer);
        onRefused?.(error, options.automatic === true);
        retryAfter = retryAfterMs(answer.header("Retry-After"));
      } catch (caught) {
        if (!(caught instanceof ApiError)) throw caught;
        error = caught;
      }

      attempts += 1;
      // A rate-limited request was refused before any work, so even one that is not repeatable may
      // be sent again; any other failure is retried only where repeating it cannot do the work twice.
      const mayRepeat = repeatable || (error.status === 429 && error.retryable);
      const delay = retryAfter ?? retryDelay(attempts - 1);
      if (!error.retryable || !mayRepeat || attempts >= ATTEMPTS || delay > MAX_RETRY_AFTER_MS) {
        log.warn(
          "{method} {path} failed after {attempts} attempt(s): {kind} {status} {code}, reference {correlationId}",
          {
            method: options.method,
            path: options.path,
            kind: error.kind,
            status: error.status,
            code: error.code,
            correlationId: error.correlationId,
            attempts,
          },
        );
        throw error;
      }
      await wait(delay, options.signal);
    }
  }

  function sendJson<Schema extends z.ZodType>(options: RequestOptions<Schema>) {
    return async (token: string) => {
      const headers = headersFor(token, "application/json");
      const device = await deviceSignal?.();
      options.signal?.throwIfAborted();
      if (device) headers["X-Device-Signal"] = device;
      if (options.body !== undefined) headers["Content-Type"] = "application/json";
      if (options.idempotencyKey !== undefined) headers["Idempotency-Key"] = options.idempotencyKey;
      if (options.ifMatch !== undefined) headers["If-Match"] = options.ifMatch;
      if (options.turnstileToken !== undefined)
        headers["X-Turnstile-Token"] = options.turnstileToken;
      return fetchOnce(
        `${origin}${options.path}`,
        {
          method: options.method,
          headers,
          ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
        },
        options.signal,
        options.timeoutMs,
      );
    };
  }

  function request<Schema extends z.ZodType>(
    options: RequestOptions<Schema>,
  ): Promise<z.output<Schema>> {
    return attempt(options, sendJson(options), parser(options.schema));
  }

  function requestPage<Schema extends z.ZodType>(
    options: RequestOptions<Schema>,
  ): Promise<Page<z.output<Schema>>> {
    const parse = parser(options.schema);
    return attempt(options, sendJson(options), (answer) => ({
      body: parse(answer),
      // Absent on the last page; an empty header is no cursor either.
      nextCursor: answer.header("X-Next-Cursor") || null,
    }));
  }

  function requestBytes(options: BytesOptions): Promise<Blob> {
    return attempt(
      { method: "GET", path: options.path, signal: options.signal },
      (token) =>
        fetchOnce(
          `${origin}${options.path}`,
          { method: "GET", headers: headersFor(token, options.accept) },
          options.signal,
        ),
      (answer) => answer.blob(),
    );
  }

  function upload<Schema extends z.ZodType>(
    options: UploadOptions<Schema>,
  ): Promise<z.output<Schema>> {
    return attempt(
      options,
      (token) => {
        const headers = headersFor(token, "application/json");
        headers["Content-Type"] = options.body.type || "application/octet-stream";
        if (options.idempotencyKey !== undefined)
          headers["Idempotency-Key"] = options.idempotencyKey;
        return sendFile(
          `${origin}${options.path}`,
          options.method,
          headers,
          options.body,
          options.onProgress,
          options.signal,
        );
      },
      parser(options.schema),
    );
  }

  const streamTransport: StreamTransport = {
    origin,
    tokens,
    headers: (token) => headersFor(token, "text/event-stream"),
    failure: async (response) => {
      const body = await response.text().catch(() => "");
      const refusal = failure({
        status: response.status,
        header: (name) => response.headers.get(name),
        text: () => body,
        blob: () => new Blob([body]),
      });
      onRefused?.(refusal, false);
      return refusal;
    },
  };

  function stream(options: EventStreamOptions): EventStream {
    const target: StreamTarget = { method: "GET", path: options.path };
    return followEventStream({ ...options, target: () => target }, streamTransport);
  }

  function turnStream(options: TurnStreamOptions): EventStream {
    return followEventStream(options, streamTransport);
  }

  return {
    request,
    requestPage,
    requestBytes,
    upload,
    putToStorage,
    readFromStorage,
    readFileFromStorage,
    stream,
    turnStream,
  };
}
