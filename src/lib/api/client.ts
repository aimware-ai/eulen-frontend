import type { z } from "zod";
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
} from "./retry";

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
  /** Cancels the request and any wait before a retry. The returned promise rejects with its reason. */
  signal?: AbortSignal;
}

export interface ApiClient {
  /**
   * Sends one request and resolves with its parsed body, after retrying transient failures by the
   * rules in `retry.ts`; otherwise rejects with an `ApiError`, or with the abort reason.
   */
  request<Schema extends z.ZodType>(options: RequestOptions<Schema>): Promise<z.output<Schema>>;
}

export interface ApiClientOptions {
  /** The backend's origin, e.g. `https://api.eulen.ai`. */
  baseUrl: string;
  tokens: AccessTokenSource;
  /** The interface language, sent as `Accept-Language` (§4.3). */
  language: () => string;
}

const log = logger("api");

/** Waits `ms`, or rejects with the abort reason as soon as `signal` aborts. */
function wait(ms: number, signal: AbortSignal | undefined): Promise<void> {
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

async function failure(response: Response): Promise<ApiError> {
  const correlationId = response.headers.get("X-Correlation-ID");
  let envelope: z.output<typeof errorEnvelopeSchema>["error"] | null = null;
  try {
    const parsed = errorEnvelopeSchema.safeParse(await response.json());
    envelope = parsed.success ? parsed.data.error : null;
  } catch {
    // Not JSON: a proxy's page, or an empty body. The status is what remains to go on.
  }
  const code = envelope?.code ?? null;
  return new ApiError(`The server answered ${response.status}`, {
    kind: "http",
    status: response.status,
    code,
    serverMessage: envelope?.message ?? null,
    // The backend names the language of the message it wrote, which may not be the interface's.
    serverMessageLanguage: envelope?.message
      ? contentLanguage(response.headers.get("Content-Language"))
      : null,
    details: envelope?.details ?? null,
    correlationId,
    retryable: isTransientStatus(response.status, code),
  });
}

async function parse<Schema extends z.ZodType>(
  response: Response,
  schema: Schema,
): Promise<z.output<Schema>> {
  let body: unknown;
  try {
    const text = await response.text();
    body = text === "" ? undefined : JSON.parse(text);
  } catch (error) {
    throw new ApiError("The server's answer could not be read", {
      kind: "invalid_response",
      status: response.status,
      correlationId: response.headers.get("X-Correlation-ID"),
      retryable: false,
      cause: error,
    });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError("The server's answer was not in the expected shape", {
      kind: "invalid_response",
      status: response.status,
      correlationId: response.headers.get("X-Correlation-ID"),
      retryable: false,
      cause: parsed.error,
    });
  }
  return parsed.data;
}

/**
 * The fetch-based client for `eulen-backend` (FRONTEND_TECH_STACK.md §4): a bearer token from the
 * sign-in layer on every request, `Accept-Language` from the interface, only headers the backend's CORS
 * allows (`Authorization`, `Content-Type`, `Idempotency-Key`, plus safelisted ones), responses parsed
 * with Zod, the backend's error envelope read into `ApiError` with its `X-Correlation-ID`, and
 * bounded retries with backoff and a time limit per attempt. Never cookies (`credentials: "omit"`).
 */
export function createApiClient({ baseUrl, tokens, language }: ApiClientOptions): ApiClient {
  const origin = baseUrl.replace(/\/+$/, "");

  async function send(
    options: RequestOptions<z.ZodType>,
    token: string,
  ): Promise<{ response: Response }> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "Accept-Language": language(),
      Authorization: `Bearer ${token}`,
    };
    if (options.body !== undefined) headers["Content-Type"] = "application/json";
    if (options.idempotencyKey !== undefined) headers["Idempotency-Key"] = options.idempotencyKey;

    // One controller per attempt, aborted by the caller's signal or by the attempt's time limit.
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, ATTEMPT_TIMEOUT_MS);
    const forward = () => controller.abort(options.signal?.reason);
    options.signal?.addEventListener("abort", forward, { once: true });
    try {
      const response = await fetch(`${origin}${options.path}`, {
        method: options.method,
        headers,
        credentials: "omit",
        signal: controller.signal,
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      });
      return { response };
    } catch (error) {
      if (options.signal?.aborted) throw options.signal.reason;
      if (timedOut) {
        throw new ApiError("The request took too long", {
          kind: "timeout",
          retryable: true,
          cause: error,
        });
      }
      throw new ApiError("The request could not reach the server", {
        kind: "network",
        retryable: true,
        cause: error,
      });
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forward);
    }
  }

  async function request<Schema extends z.ZodType>(
    options: RequestOptions<Schema>,
  ): Promise<z.output<Schema>> {
    const repeatable = isRepeatable(options.method, options.idempotencyKey);
    let token = await tokens.getAccessToken();
    let refreshed = false;
    let attempt = 0;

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
        const { response } = await send(options, token);
        if (response.status === 401) {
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
            correlationId: response.headers.get("X-Correlation-ID"),
            retryable: false,
          });
        }
        if (response.ok) return await parse(response, options.schema);
        error = await failure(response);
        retryAfter = retryAfterMs(response.headers.get("Retry-After"));
      } catch (caught) {
        if (!(caught instanceof ApiError)) throw caught;
        error = caught;
      }

      attempt += 1;
      // A rate-limited request was refused before any work, so even one that is not repeatable may
      // be sent again; any other failure is retried only where repeating it cannot do the work twice.
      const mayRepeat = repeatable || (error.status === 429 && error.retryable);
      const delay = retryAfter ?? retryDelay(attempt - 1);
      if (!error.retryable || !mayRepeat || attempt >= ATTEMPTS || delay > MAX_RETRY_AFTER_MS) {
        log.warn(
          "{method} {path} failed after {attempts} attempt(s): {kind} {status} {code}, reference {correlationId}",
          {
            method: options.method,
            path: options.path,
            kind: error.kind,
            status: error.status,
            code: error.code,
            correlationId: error.correlationId,
            attempts: attempt,
          },
        );
        throw error;
      }
      await wait(delay, options.signal);
    }
  }

  return { request };
}
