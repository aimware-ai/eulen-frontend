import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "./zod";
import { type AccessTokenSource, createApiClient } from "./client";
import { ApiError, isAbortError } from "./errors";
import { ATTEMPT_TIMEOUT_MS } from "./retry";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  // Full jitter waits a random share of each backoff step; the largest share keeps waits exact.
  vi.spyOn(Math, "random").mockReturnValue(1);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
});

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function envelope(code: string, message: string | null = null) {
  return { error: { code, message, details: null } };
}

function tokens(overrides: Partial<AccessTokenSource> = {}): AccessTokenSource {
  return {
    getAccessToken: vi.fn<() => Promise<string | null>>().mockResolvedValue("token-1"),
    refreshAccessToken: vi.fn<() => Promise<string | null>>().mockResolvedValue("token-2"),
    ...overrides,
  };
}

const itemSchema = z.object({ id: z.string() });

function client(source: AccessTokenSource = tokens(), language = "ar") {
  return createApiClient({
    baseUrl: "https://api.test/",
    tokens: source,
    language: () => language,
  });
}

function sentHeaders(call: number): Headers {
  return new Headers(fetchMock.mock.calls[call]?.[1]?.headers);
}

/** Settles `promise` while advancing fake time, the way a backoff or a time limit needs. */
async function settle<T>(promise: Promise<T>): Promise<PromiseSettledResult<T>> {
  const settled = Promise.allSettled([promise]);
  await vi.runAllTimersAsync();
  const [result] = await settled;
  if (result === undefined) throw new Error("no result");
  return result;
}

function rejection(result: PromiseSettledResult<unknown>): unknown {
  if (result.status !== "rejected") throw new Error("expected the request to fail");
  return result.reason;
}

describe("createApiClient", () => {
  it("tells of each refusal, and whether the app sent the request on its own", async () => {
    const onRefused = vi.fn<(error: ApiError, automatic: boolean) => void>();
    const api = createApiClient({
      baseUrl: "https://api.test/",
      tokens: tokens(),
      language: () => "en",
      onRefused,
    });
    for (const automatic of [false, true]) {
      fetchMock.mockResolvedValueOnce(json(403, envelope("consent_required")));
      await expect(
        api.request({ method: "PUT", path: "/v1/things/a", schema: itemSchema, automatic }),
      ).rejects.toMatchObject({ code: "consent_required" });
      expect(onRefused).toHaveBeenLastCalledWith(
        expect.objectContaining({ code: "consent_required" }),
        automatic,
      );
    }
    expect(onRefused).toHaveBeenCalledTimes(2);
  });

  it("sends the bearer token, the interface language and no cookies, and parses the answer", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { id: "a" }));

    const result = await client().request({
      method: "GET",
      path: "/v1/things",
      schema: itemSchema,
    });

    expect(result).toEqual({ id: "a" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://api.test/v1/things");
    expect(init?.method).toBe("GET");
    expect(init?.credentials).toBe("omit");
    expect(init?.body).toBeUndefined();
    const headers = sentHeaders(0);
    expect(headers.get("Authorization")).toBe("Bearer token-1");
    expect(headers.get("Accept-Language")).toBe("ar");
    expect(headers.get("Content-Type")).toBeNull();
    expect(headers.get("Idempotency-Key")).toBeNull();
  });

  it("sends only headers the backend's CORS allows", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { id: "a" }));
    await client().request({
      method: "POST",
      path: "/v1/things",
      body: { name: "x" },
      idempotencyKey: "key-1",
      schema: itemSchema,
    });
    const allowed = new Set([
      // `ALLOWED_HEADERS` in eulen-backend's `eulen/security/headers.py`, and CORS-safelisted ones.
      "authorization",
      "content-type",
      "idempotency-key",
      "accept",
      "accept-language",
    ]);
    for (const [name] of sentHeaders(0)) expect(allowed).toContain(name);
    expect(sentHeaders(0).get("Content-Type")).toBe("application/json");
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe('{"name":"x"}');
  });

  it("sends the version a write was made against as If-Match only when given one", async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, { id: "a" }))
      .mockResolvedValueOnce(json(200, { id: "a" }));
    await client().request({
      method: "PATCH",
      path: "/v1/documents/d",
      body: { content: {} },
      ifMatch: "7",
      schema: itemSchema,
    });
    await client().request({ method: "PATCH", path: "/v1/documents/d", schema: itemSchema });
    expect(sentHeaders(0).get("If-Match")).toBe("7");
    expect(sentHeaders(1).get("If-Match")).toBeNull();
  });

  it("sends the device's signal for as long as there is one", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json(200, { id: "a" })));
    const deviceSignal = vi
      .fn<() => Promise<string | null>>()
      .mockResolvedValueOnce("device-1")
      .mockResolvedValueOnce(null);
    const api = createApiClient({
      baseUrl: "https://api.test",
      tokens: tokens(),
      language: () => "en",
      deviceSignal,
    });
    const read = () => api.request({ method: "GET", path: "/v1/me", schema: itemSchema });
    await read();
    await read();
    expect(sentHeaders(0).get("X-Device-Signal")).toBe("device-1");
    expect(sentHeaders(1).get("X-Device-Signal")).toBeNull();
  });

  it("sends nothing when the caller gives up while the device's signal is read", async () => {
    const stop = new AbortController();
    const api = createApiClient({
      baseUrl: "https://api.test",
      tokens: tokens(),
      language: () => "en",
      deviceSignal: () => {
        stop.abort();
        return Promise.resolve("device-1");
      },
    });
    const sent = api.request({
      method: "GET",
      path: "/v1/me",
      schema: itemSchema,
      signal: stop.signal,
    });
    await expect(sent).rejects.toSatisfy(isAbortError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends a security check's token as X-Turnstile-Token only when given one, on every retry", async () => {
    vi.useFakeTimers();
    fetchMock
      .mockResolvedValueOnce(json(503, envelope("unavailable")))
      .mockResolvedValueOnce(json(200, { id: "a" }));
    const answer = settle(
      client().request({
        method: "GET",
        path: "/v1/me",
        schema: itemSchema,
        turnstileToken: "check-1",
      }),
    );
    expect((await answer).status).toBe("fulfilled");
    expect(sentHeaders(0).get("X-Turnstile-Token")).toBe("check-1");
    expect(sentHeaders(1).get("X-Turnstile-Token")).toBe("check-1");
    // An allowed header (eulen-backend `ALLOWED_HEADERS`), never sent unasked.
    fetchMock.mockResolvedValueOnce(json(200, { id: "a" }));
    await client().request({ method: "GET", path: "/v1/me", schema: itemSchema });
    expect(sentHeaders(2).get("X-Turnstile-Token")).toBeNull();
  });

  it("accepts an empty answer where the schema expects none", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(
      client().request({ method: "DELETE", path: "/v1/things/a", schema: z.undefined() }),
    ).resolves.toBeUndefined();
  });

  it("reads the backend's error envelope and its correlation id, and does not retry a refusal", async () => {
    fetchMock.mockResolvedValueOnce(
      json(404, envelope("not_found", "Not found."), { "X-Correlation-ID": "corr-1" }),
    );

    const error = await client()
      .request({ method: "PUT", path: "/v1/things/a", schema: itemSchema })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      kind: "http",
      status: 404,
      code: "not_found",
      serverMessage: "Not found.",
      correlationId: "corr-1",
      retryable: false,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("takes the message's language from the backend's Content-Language, which may not be the interface's", async () => {
    fetchMock.mockResolvedValueOnce(
      json(404, envelope("not_found", "لا أستطيع العثور على ذلك."), { "Content-Language": "ar" }),
    );
    const stated = await client(tokens(), "en")
      .request({ method: "GET", path: "/v1/things/a", schema: itemSchema })
      .catch((caught: unknown) => caught);
    expect(stated).toMatchObject({ serverMessageLanguage: "ar" });

    // No header, several languages, or one the interface does not have: no language is assumed.
    for (const header of [null, "ar, en", "fr"]) {
      fetchMock.mockResolvedValueOnce(
        json(
          404,
          envelope("not_found", "Not found."),
          header === null ? {} : { "Content-Language": header },
        ),
      );
      const error = await client()
        .request({ method: "GET", path: "/v1/things/a", schema: itemSchema })
        .catch((caught: unknown) => caught);
      expect(error).toMatchObject({ serverMessageLanguage: null });
    }

    // A refusal with no message has no language to name.
    fetchMock.mockResolvedValueOnce(
      json(422, envelope("invalid_scope"), { "Content-Language": "ar" }),
    );
    const bare = await client()
      .request({ method: "GET", path: "/v1/things/a", schema: itemSchema })
      .catch((caught: unknown) => caught);
    expect(bare).toMatchObject({ serverMessage: null, serverMessageLanguage: null });
  });

  it("keeps the status of a failure whose body is not the envelope", async () => {
    fetchMock.mockResolvedValueOnce(json(422, { detail: [{ loc: ["path", "id"] }] }));
    const error = await client()
      .request({ method: "GET", path: "/v1/things/x", schema: itemSchema })
      .catch((caught: unknown) => caught);
    expect(error).toMatchObject({ kind: "http", status: 422, code: null, retryable: false });
  });

  it("refuses an answer that does not match the schema, without retrying", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { id: 42 }));
    const error = await client()
      .request({ method: "GET", path: "/v1/things", schema: itemSchema })
      .catch((caught: unknown) => caught);
    expect(error).toMatchObject({ kind: "invalid_response", status: 200, retryable: false });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries a transient failure with backoff and succeeds", async () => {
    vi.useFakeTimers();
    fetchMock
      .mockResolvedValueOnce(json(503, envelope("provider_unavailable")))
      .mockResolvedValueOnce(new Response("Bad gateway", { status: 502 }))
      .mockResolvedValueOnce(json(200, { id: "a" }));

    const pending = client().request({ method: "GET", path: "/v1/things", schema: itemSchema });
    await vi.advanceTimersByTimeAsync(399);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(800);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    await expect(pending).resolves.toEqual({ id: "a" });
  });

  it("gives up after three attempts and reports the last failure", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(() =>
      Promise.resolve(json(500, envelope("internal"), { "X-Correlation-ID": "corr-9" })),
    );

    const error = rejection(
      await settle(client().request({ method: "GET", path: "/v1/things", schema: itemSchema })),
    );

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(error).toMatchObject({
      kind: "http",
      status: 500,
      correlationId: "corr-9",
      retryable: true,
    });
  });

  it("does not retry a POST without an idempotency key, and retries one with it, with the same key", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(() =>
      Promise.resolve(json(503, envelope("provider_unavailable"))),
    );

    await settle(
      client().request({ method: "POST", path: "/v1/things", body: {}, schema: itemSchema }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockClear();
    await settle(
      client().request({
        method: "POST",
        path: "/v1/things",
        body: {},
        idempotencyKey: "same-key",
        schema: itemSchema,
      }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
    for (const call of [0, 1, 2]) expect(sentHeaders(call).get("Idempotency-Key")).toBe("same-key");
  });

  it("retries the bare rate limit, waiting as long as Retry-After asks, but never a plan's window", async () => {
    vi.useFakeTimers();
    fetchMock
      .mockResolvedValueOnce(json(429, envelope("rate_limited"), { "Retry-After": "2" }))
      .mockResolvedValueOnce(json(200, { id: "a" }));

    const pending = client().request({
      method: "POST",
      path: "/v1/things",
      body: {},
      schema: itemSchema,
    });
    await vi.advanceTimersByTimeAsync(1_999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toEqual({ id: "a" });

    fetchMock.mockReset();
    fetchMock.mockResolvedValue(
      json(429, envelope("window_exhausted", "Your window resets soon.")),
    );
    const error = rejection(
      await settle(client().request({ method: "GET", path: "/v1/things", schema: itemSchema })),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(error).toMatchObject({ code: "window_exhausted", retryable: false });
  });

  it("stops rather than wait longer than its limit for a Retry-After", async () => {
    fetchMock.mockResolvedValueOnce(json(429, envelope("rate_limited"), { "Retry-After": "120" }));
    const error = await client()
      .request({ method: "GET", path: "/v1/things", schema: itemSchema })
      .catch((caught: unknown) => caught);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(error).toMatchObject({ status: 429, retryable: true });
  });

  it("retries a network failure, and reports it as one", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("Failed to fetch")));

    const error = rejection(
      await settle(client().request({ method: "PUT", path: "/v1/things/a", schema: itemSchema })),
    );

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(error).toMatchObject({ kind: "network", status: null, retryable: true });
  });

  it("abandons an attempt at its time limit and reports a timeout", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("The operation was aborted.", "AbortError")),
          );
        }),
    );

    const pending = client().request({ method: "GET", path: "/v1/things", schema: itemSchema });
    await vi.advanceTimersByTimeAsync(ATTEMPT_TIMEOUT_MS - 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const error = rejection(await settle(pending));

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(error).toMatchObject({ kind: "timeout", retryable: true });
  });

  it("rejects with the caller's abort, never an ApiError, and does not retry", async () => {
    fetchMock.mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("The operation was aborted.", "AbortError")),
          );
        }),
    );
    const controller = new AbortController();

    const pending = client().request({
      method: "GET",
      path: "/v1/things",
      schema: itemSchema,
      signal: controller.signal,
    });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    controller.abort();
    const error = await pending.catch((caught: unknown) => caught);

    expect(isAbortError(error)).toBe(true);
    expect(error).not.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("stops waiting for a retry as soon as the caller aborts", async () => {
    vi.useFakeTimers();
    fetchMock.mockResolvedValue(json(503, envelope("provider_unavailable")));
    const controller = new AbortController();

    const pending = client()
      .request({ method: "GET", path: "/v1/things", schema: itemSchema, signal: controller.signal })
      .catch((caught: unknown) => caught);
    await vi.advanceTimersByTimeAsync(100);
    controller.abort();

    expect(isAbortError(await pending)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refreshes the token once after a 401 and tries again with the new one", async () => {
    const refresh = vi.fn<() => Promise<string | null>>().mockResolvedValue("token-2");
    const source = tokens({ refreshAccessToken: refresh });
    fetchMock
      .mockResolvedValueOnce(json(401, envelope("unauthenticated")))
      .mockResolvedValueOnce(json(200, { id: "a" }));

    await expect(
      client(source).request({ method: "GET", path: "/v1/things", schema: itemSchema }),
    ).resolves.toEqual({ id: "a" });

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(sentHeaders(0).get("Authorization")).toBe("Bearer token-1");
    expect(sentHeaders(1).get("Authorization")).toBe("Bearer token-2");
  });

  it("never loops on an authentication failure", async () => {
    const refresh = vi.fn<() => Promise<string | null>>().mockResolvedValue("token-2");
    const source = tokens({ refreshAccessToken: refresh });
    // A response per call, as a server sends: the client reads each one's body.
    fetchMock.mockImplementation(() =>
      Promise.resolve(json(401, envelope("unauthenticated"), { "X-Correlation-ID": "c" })),
    );

    const error = await client(source)
      .request({ method: "GET", path: "/v1/things", schema: itemSchema })
      .catch((caught: unknown) => caught);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(error).toMatchObject({
      kind: "signed_out",
      status: 401,
      correlationId: "c",
      retryable: false,
    });
  });

  it("is signed out when the refresh fails, and when there is no session at all", async () => {
    const refreshFails = tokens({
      refreshAccessToken: vi.fn<() => Promise<string | null>>().mockResolvedValue(null),
    });
    fetchMock.mockResolvedValueOnce(json(401, envelope("unauthenticated")));
    await expect(
      client(refreshFails).request({ method: "GET", path: "/v1/things", schema: itemSchema }),
    ).rejects.toMatchObject({ kind: "signed_out" });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockClear();
    const signedOut = tokens({
      getAccessToken: vi.fn<() => Promise<string | null>>().mockResolvedValue(null),
    });
    await expect(
      client(signedOut).request({ method: "GET", path: "/v1/things", schema: itemSchema }),
    ).rejects.toMatchObject({ kind: "signed_out" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("requestPage", () => {
  const pageSchema = z.array(itemSchema);

  it("parses the page and takes the next page's cursor from X-Next-Cursor", async () => {
    fetchMock.mockResolvedValueOnce(
      json(200, [{ id: "a" }, { id: "b" }], { "X-Next-Cursor": "opaque.token" }),
    );

    const page = await client().requestPage({
      method: "GET",
      path: "/v1/library/items?limit=2",
      schema: pageSchema,
    });

    expect(page).toEqual({ body: [{ id: "a" }, { id: "b" }], nextCursor: "opaque.token" });
    expect(sentHeaders(0).get("Authorization")).toBe("Bearer token-1");
  });

  it("has no next page when the header is absent or empty", async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, [{ id: "a" }]))
      .mockResolvedValueOnce(json(200, [], { "X-Next-Cursor": "" }));

    const last = await client().requestPage({ method: "GET", path: "/v1/x", schema: pageSchema });
    const empty = await client().requestPage({ method: "GET", path: "/v1/x", schema: pageSchema });

    expect(last.nextCursor).toBeNull();
    expect(empty).toEqual({ body: [], nextCursor: null });
  });

  it("refuses a page in the wrong shape and reads a refusal like any request", async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, { items: [] }))
      .mockResolvedValueOnce(json(422, envelope("invalid_scope"), { "X-Correlation-ID": "c-1" }));

    await expect(
      client().requestPage({ method: "GET", path: "/v1/x", schema: pageSchema }),
    ).rejects.toMatchObject({ kind: "invalid_response" });
    await expect(
      client().requestPage({ method: "GET", path: "/v1/x", schema: pageSchema }),
    ).rejects.toMatchObject({
      kind: "http",
      status: 422,
      code: "invalid_scope",
      correlationId: "c-1",
    });
  });
});

describe("requestBytes", () => {
  it("fetches bytes with the bearer token and the type it accepts, as a Blob of the server's type", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(new Uint8Array([82, 73, 70, 70]), {
        status: 200,
        headers: { "Content-Type": "image/webp" },
      }),
    );

    const blob = await client().requestBytes({
      path: "/v1/pictures/p?size=96",
      accept: "image/webp",
    });

    expect(blob.type).toBe("image/webp");
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(new Uint8Array([82, 73, 70, 70]));
    expect(sentHeaders(0).get("Accept")).toBe("image/webp");
    expect(sentHeaders(0).get("Authorization")).toBe("Bearer token-1");
  });

  it("reads a refusal into an ApiError like any request", async () => {
    fetchMock.mockResolvedValueOnce(json(404, envelope("not_found"), { "X-Correlation-ID": "n" }));

    await expect(
      client().requestBytes({ path: "/v1/pictures/p", accept: "image/webp" }),
    ).rejects.toMatchObject({ kind: "http", status: 404, code: "not_found", correlationId: "n" });
  });
});

/** A stand-in for the browser's `XMLHttpRequest`, scripted per test. */
class FakeXhr {
  static instances: FakeXhr[] = [];
  static script: (xhr: FakeXhr) => void = () => undefined;

  method = "";
  url = "";
  headers: Record<string, string> = {};
  body: unknown = null;
  status = 0;
  response: unknown = "";
  responseType = "";
  withCredentials = true;
  responseHeaders: Record<string, string> = {};
  private listeners: Record<string, (() => void)[]> = {};
  upload = {
    listeners: [] as ((event: {
      loaded: number;
      total: number;
      lengthComputable: boolean;
    }) => void)[],
    addEventListener: (
      _type: string,
      listener: (event: { loaded: number; total: number; lengthComputable: boolean }) => void,
    ) => {
      this.upload.listeners.push(listener);
    },
  };

  constructor() {
    FakeXhr.instances.push(this);
  }

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }

  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }

  getResponseHeader(name: string) {
    return this.responseHeaders[name] ?? null;
  }

  addEventListener(type: string, listener: () => void) {
    (this.listeners[type] ??= []).push(listener);
  }

  emit(type: string) {
    for (const listener of this.listeners[type] ?? []) listener();
  }

  progress(loaded: number, total: number) {
    for (const listener of this.upload.listeners)
      listener({ loaded, total, lengthComputable: true });
  }

  answer(status: number, body: unknown, headers: Record<string, string> = {}) {
    this.status = status;
    this.response = JSON.stringify(body);
    this.responseHeaders = headers;
    this.emit("load");
  }

  send(body: unknown) {
    this.body = body;
    queueMicrotask(() => FakeXhr.script(this));
  }

  abort() {
    this.emit("abort");
  }
}

describe("upload", () => {
  beforeEach(() => {
    FakeXhr.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
  });

  const answerSchema = z.object({ picture: z.object({ id: z.string() }) });
  const file = new Blob([new Uint8Array(1000)], { type: "image/jpeg" });

  it("sends the file as it is with its type, reports progress, and parses the answer", async () => {
    FakeXhr.script = (xhr) => {
      xhr.progress(400, 1000);
      xhr.progress(1000, 1000);
      xhr.answer(200, { picture: { id: "p1" } });
    };
    const progress: [number, number][] = [];

    const answer = await client().upload({
      method: "PUT",
      path: "/v1/me/picture",
      body: file,
      schema: answerSchema,
      onProgress: (sent, total) => progress.push([sent, total]),
    });

    const [xhr] = FakeXhr.instances;
    expect(answer).toEqual({ picture: { id: "p1" } });
    expect(xhr?.method).toBe("PUT");
    expect(xhr?.url).toBe("https://api.test/v1/me/picture");
    expect(xhr?.body).toBe(file);
    expect(xhr?.withCredentials).toBe(false);
    expect(xhr?.headers).toMatchObject({
      Authorization: "Bearer token-1",
      "Content-Type": "image/jpeg",
      "Accept-Language": "ar",
    });
    expect(progress).toEqual([
      [0, 1000],
      [400, 1000],
      [1000, 1000],
    ]);
  });

  it("reads the backend's refusal with its copy and correlation id, and does not retry it", async () => {
    FakeXhr.script = (xhr) =>
      xhr.answer(
        415,
        {
          error: {
            code: "picture_rejected",
            message: "Choose a JPEG, PNG or WebP image.",
            details: null,
          },
        },
        { "X-Correlation-ID": "u" },
      );

    const error = await client()
      .upload({ method: "PUT", path: "/v1/me/picture", body: file, schema: answerSchema })
      .catch((caught: unknown) => caught);

    expect(FakeXhr.instances).toHaveLength(1);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      code: "picture_rejected",
      serverMessage: "Choose a JPEG, PNG or WebP image.",
      correlationId: "u",
      retryable: false,
    });
  });

  it("retries a PUT after a network failure, and refreshes the token after a 401", async () => {
    let call = 0;
    FakeXhr.script = (xhr) => {
      call += 1;
      if (call === 1) xhr.emit("error");
      else if (call === 2) xhr.answer(401, envelope("unauthenticated"));
      else xhr.answer(200, { picture: { id: "p2" } });
    };

    const answer = await client().upload({
      method: "PUT",
      path: "/v1/me/picture",
      body: file,
      schema: answerSchema,
    });

    expect(answer.picture.id).toBe("p2");
    expect(FakeXhr.instances.map((xhr) => xhr.headers["Authorization"])).toEqual([
      "Bearer token-1",
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });

  it("rejects with the caller's abort and stops the transfer", async () => {
    FakeXhr.script = () => undefined;
    const controller = new AbortController();

    const pending = client()
      .upload({
        method: "PUT",
        path: "/v1/me/picture",
        body: file,
        schema: answerSchema,
        signal: controller.signal,
      })
      .catch((caught: unknown) => caught);
    await vi.waitFor(() => expect(FakeXhr.instances).toHaveLength(1));
    controller.abort();

    expect(isAbortError(await pending)).toBe(true);
    expect(FakeXhr.instances).toHaveLength(1);
  });
});

describe("object storage", () => {
  beforeEach(() => {
    FakeXhr.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
  });

  const file = new Blob([new Uint8Array(1000)], { type: "application/pdf" });
  const signed = "https://bucket.storage.test/att/ab/abcd?X-Amz-Signature=secret";

  it("puts a file at its presigned address with only the signed headers: no token, no cookies", async () => {
    FakeXhr.script = (xhr) => {
      xhr.progress(1000, 1000);
      xhr.status = 200;
      xhr.emit("load");
    };
    const getAccessToken = vi.fn<() => Promise<string | null>>();
    const progress: number[] = [];

    await client(tokens({ getAccessToken })).putToStorage({
      url: signed,
      headers: { "Content-Type": "application/pdf" },
      body: file,
      onProgress: (sent) => progress.push(sent),
    });

    const [xhr] = FakeXhr.instances;
    expect(xhr?.method).toBe("PUT");
    expect(xhr?.url).toBe(signed);
    expect(xhr?.body).toBe(file);
    expect(xhr?.withCredentials).toBe(false);
    expect(xhr?.headers).toEqual({ "Content-Type": "application/pdf" });
    expect(getAccessToken).not.toHaveBeenCalled();
    expect(progress).toEqual([0, 1000]);
  });

  it("retries a storage PUT after a network failure, but not a refused signature", async () => {
    vi.useFakeTimers();
    let call = 0;
    FakeXhr.script = (xhr) => {
      call += 1;
      if (call === 1) xhr.emit("error");
      else {
        xhr.status = 200;
        xhr.emit("load");
      }
    };
    await expect(
      settle(client().putToStorage({ url: signed, headers: {}, body: file })),
    ).resolves.toMatchObject({ status: "fulfilled" });
    expect(FakeXhr.instances).toHaveLength(2);

    FakeXhr.instances = [];
    FakeXhr.script = (xhr) => {
      xhr.status = 403;
      xhr.response = "<Error><Code>SignatureDoesNotMatch</Code></Error>";
      xhr.emit("load");
    };
    const refused = rejection(
      await settle(client().putToStorage({ url: signed, headers: {}, body: file })),
    );
    expect(FakeXhr.instances).toHaveLength(1);
    expect(refused).toMatchObject({ kind: "http", status: 403, retryable: false });
  });

  it("never logs a presigned address's signature", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    FakeXhr.script = (xhr) => {
      xhr.status = 403;
      xhr.emit("load");
    };
    await client()
      .putToStorage({ url: signed, headers: {}, body: file })
      .catch(() => undefined);
    for (const call of warn.mock.calls) expect(JSON.stringify(call)).not.toContain("secret");
  });

  it("reads bytes from a presigned address without the token or cookies", async () => {
    const getAccessToken = vi.fn<() => Promise<string | null>>();
    fetchMock.mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), { headers: { "Content-Type": "image/png" } }),
    );

    const blob = await client(tokens({ getAccessToken })).readFromStorage(signed);

    expect(blob.type).toBe("image/png");
    expect(blob.size).toBe(3);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(signed);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: "GET", credentials: "omit" });
    expect(sentHeaders(0).has("Authorization")).toBe(false);
    expect(getAccessToken).not.toHaveBeenCalled();
  });

  it("reads a whole file telling its progress, without the token, and does not retry a lapsed address", async () => {
    const getAccessToken = vi.fn<() => Promise<string | null>>();
    const chunks = [new Uint8Array([1, 2]), new Uint8Array([3, 4, 5])];
    fetchMock.mockResolvedValueOnce(
      new Response(
        new ReadableStream({
          start(controller) {
            for (const chunk of chunks) controller.enqueue(chunk);
            controller.close();
          },
        }),
        { headers: { "Content-Type": "application/pdf", "Content-Length": "5" } },
      ),
    );
    const progress: [number, number | null][] = [];

    const blob = await client(tokens({ getAccessToken })).readFileFromStorage(signed, {
      onProgress: (received, total) => progress.push([received, total]),
    });

    expect(blob.type).toBe("application/pdf");
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4, 5]));
    expect(progress).toEqual([
      [2, 5],
      [5, 5],
    ]);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: "GET", credentials: "omit" });
    expect(sentHeaders(0).has("Authorization")).toBe(false);
    expect(getAccessToken).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce(new Response("expired", { status: 403 }));
    const refused = await client()
      .readFileFromStorage(signed)
      .catch((error: unknown) => error);
    expect(refused).toMatchObject({ kind: "http", status: 403, retryable: false });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
