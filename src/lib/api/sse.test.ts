import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "./client";
import { ApiError } from "./errors";
import {
  createEventStreamParser,
  type EventStream,
  reconnectDelay,
  type StreamEvent,
  type StreamStatus,
  type StreamTarget,
} from "./sse";

function parse(...chunks: string[]) {
  const events: StreamEvent[] = [];
  let comments = 0;
  const retries: number[] = [];
  const parser = createEventStreamParser({
    onEvent: (event) => events.push(event),
    onComment: () => (comments += 1),
    onRetry: (milliseconds) => retries.push(milliseconds),
  });
  for (const chunk of chunks) parser.push(chunk);
  return { events, comments, retries };
}

describe("the event-stream parser (WHATWG rules)", () => {
  it("reads named events, their ids and JSON data", () => {
    const { events } = parse('event: presence\nid: 5-0\ndata: {"a":1}\n\n');
    expect(events).toEqual([{ event: "presence", data: '{"a":1}', lastEventId: "5-0" }]);
  });

  it("joins data lines with a line feed, and names an unnamed event `message`", () => {
    const { events } = parse("data: one\ndata: two\n\n");
    expect(events).toEqual([{ event: "message", data: "one\ntwo", lastEventId: null }]);
  });

  it("takes CR, LF and CRLF line endings, and chunks split anywhere — even inside a CRLF", () => {
    const whole = "event: a\r\ndata: 1\r\n\r\nevent: b\rdata: 2\r\rdata: 3\n\n";
    const one = parse(whole).events;
    const split = parse(...whole.split("")).events;
    const crlf = parse("event: c\r", "\ndata: 4\r", "\n\r", "\n").events;
    expect(one).toEqual([
      { event: "a", data: "1", lastEventId: null },
      { event: "b", data: "2", lastEventId: null },
      { event: "message", data: "3", lastEventId: null },
    ]);
    expect(split).toEqual(one);
    expect(crlf).toEqual([{ event: "c", data: "4", lastEventId: null }]);
  });

  it("treats a leading colon as a comment, and strips only one space after a field's colon", () => {
    const { events, comments } = parse(": keep-alive\n\ndata:  two spaces\ndata:none\n\n");
    expect(comments).toBe(1);
    expect(events).toEqual([{ event: "message", data: " two spaces\nnone", lastEventId: null }]);
  });

  it("keeps the last id across events, ignores an id with NUL, and an id alone dispatches nothing", () => {
    const { events } = parse("id: 1-0\n\nid: 2\u00000\ndata: x\n\ndata: y\n\n");
    expect(events).toEqual([
      { event: "message", data: "x", lastEventId: "1-0" },
      { event: "message", data: "y", lastEventId: "1-0" },
    ]);
  });

  it("reads `retry` only when it is digits, ignores unknown fields, and drops an unfinished event", () => {
    const { events, retries } = parse("retry: 2500\nretry: soon\nfoo: bar\ndata: z\n\ndata: cut");
    expect(retries).toEqual([2500]);
    expect(events).toEqual([{ event: "message", data: "z", lastEventId: null }]);
  });
});

describe("reconnectDelay", () => {
  it("backs off exponentially with full jitter, capped at thirty seconds", () => {
    expect(reconnectDelay(0, 1000, () => 1)).toBe(1000);
    expect(reconnectDelay(3, 1000, () => 1)).toBe(8000);
    expect(reconnectDelay(10, 1000, () => 1)).toBe(30_000);
    expect(reconnectDelay(10, 1000, () => 0.5)).toBe(15_000);
  });
});

// ------------------------------------------------------------------------- following ---

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(Math, "random").mockReturnValue(0);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
});

/** A stream body the test writes to, chunk by chunk, and may end or break. */
function controllable() {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(start) {
      controller = start;
    },
  });
  const encoder = new TextEncoder();
  return {
    response: () =>
      new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } }),
    write: (text: string) => controller.enqueue(encoder.encode(text)),
    end: () => controller.close(),
    break: () => controller.error(new TypeError("network")),
  };
}

function follow(
  overrides: { token?: () => Promise<string | null>; refresh?: () => Promise<string | null> } = {},
  idleTimeoutMs?: number,
) {
  const events: StreamEvent[] = [];
  const statuses: { status: StreamStatus; error: ApiError | null }[] = [];
  const getAccessToken = vi.fn<() => Promise<string | null>>(
    overrides.token ?? (() => Promise.resolve("token-1")),
  );
  const refreshAccessToken = vi.fn<() => Promise<string | null>>(
    overrides.refresh ?? (() => Promise.resolve("token-2")),
  );
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: { getAccessToken, refreshAccessToken },
    language: () => "ar",
  });
  const stream: EventStream = client.stream({
    path: "/v1/presence/stream",
    onEvent: (event) => events.push(event),
    onStatus: (status, error) => statuses.push({ status, error }),
    ...(idleTimeoutMs === undefined ? {} : { idleTimeoutMs }),
  });
  return { stream, events, statuses, refreshAccessToken };
}

function unauthorized(): Promise<Response> {
  return Promise.resolve(new Response(null, { status: 401, headers: { "X-Correlation-ID": "c" } }));
}

function sent(call: number): Headers {
  return new Headers(fetchMock.mock.calls[call]?.[1]?.headers);
}

describe("following a stream", () => {
  it("sends the bearer token and the language, never cookies, and delivers each event", async () => {
    const body = controllable();
    fetchMock.mockResolvedValueOnce(body.response());
    const { stream, events, statuses } = follow();

    body.write('event: presence\nid: 7-0\ndata: {"x":1}\n\n');
    await vi.waitFor(() => expect(events).toHaveLength(1));

    expect(sent(0).get("Authorization")).toBe("Bearer token-1");
    expect(sent(0).get("Accept")).toBe("text/event-stream");
    expect(sent(0).get("Accept-Language")).toBe("ar");
    expect(sent(0).get("Last-Event-ID")).toBeNull();
    expect(fetchMock.mock.calls[0]?.[1]?.credentials).toBe("omit");
    expect(statuses.map((entry) => entry.status)).toEqual(["connecting", "open"]);
    expect(stream.lastEventId).toBe("7-0");
    stream.close();
  });

  it("resumes after a dropped connection with Last-Event-ID, and after the server ends it", async () => {
    const first = controllable();
    const second = controllable();
    const third = controllable();
    fetchMock
      .mockResolvedValueOnce(first.response())
      .mockResolvedValueOnce(second.response())
      .mockResolvedValueOnce(third.response());
    const { stream, events, statuses } = follow();

    first.write("event: presence\nid: 1-0\ndata: a\n\n");
    await vi.waitFor(() => expect(events).toHaveLength(1));
    first.break();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(sent(1).get("Last-Event-ID")).toBe("1-0");

    second.write("event: presence\nid: 2-0\ndata: b\n\n");
    await vi.waitFor(() => expect(events).toHaveLength(2));
    second.end();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    expect(sent(2).get("Last-Event-ID")).toBe("2-0");
    expect(statuses.filter((entry) => entry.status === "reconnecting")).toHaveLength(2);
    expect(statuses.find((entry) => entry.status === "reconnecting")?.error?.kind).toBe("network");
    stream.close();
  });

  it("replaces a connection that goes silent beyond the idle limit", async () => {
    const quiet = controllable();
    const next = controllable();
    fetchMock.mockResolvedValueOnce(quiet.response()).mockResolvedValueOnce(next.response());
    const { stream, statuses } = follow({}, 50);

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(statuses.find((entry) => entry.status === "reconnecting")?.error?.kind).toBe("timeout");
    stream.close();
  });

  it("keeps a connection whose keep-alives arrive, however long it is quiet otherwise", async () => {
    const alive = controllable();
    fetchMock.mockResolvedValueOnce(alive.response());
    const { stream } = follow({}, 80);

    for (let beat = 0; beat < 5; beat += 1) {
      alive.write(": keep-alive\n\n");
      await new Promise((resolve) => setTimeout(resolve, 30));
    }

    expect(fetchMock).toHaveBeenCalledTimes(1);
    stream.close();
  });

  it("refreshes the token once after a 401, and closes signed out when that fails too", async () => {
    fetchMock.mockImplementation(unauthorized);
    const { statuses, refreshAccessToken } = follow();

    await vi.waitFor(() => expect(statuses.at(-1)?.status).toBe("closed"));

    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sent(1).get("Authorization")).toBe("Bearer token-2");
    expect(statuses.at(-1)?.error).toMatchObject({ kind: "signed_out", correlationId: "c" });
  });

  it("waits and tries the refresh again when the sign-in server cannot be reached, keeping the stream", async () => {
    const open = controllable();
    fetchMock.mockImplementationOnce(unauthorized).mockResolvedValueOnce(open.response());
    let attempts = 0;
    const { stream, events, statuses, refreshAccessToken } = follow({
      refresh: () => {
        attempts += 1;
        return attempts === 1
          ? Promise.reject(new ApiError("unreachable", { kind: "network", retryable: false }))
          : Promise.resolve("token-2");
      },
    });

    open.write("event: presence\ndata: a\n\n");
    await vi.waitFor(() => expect(events).toHaveLength(1));

    expect(refreshAccessToken).toHaveBeenCalledTimes(2);
    expect(sent(1).get("Authorization")).toBe("Bearer token-2");
    expect(statuses.find((entry) => entry.status === "reconnecting")?.error?.kind).toBe("network");
    expect(statuses.some((entry) => entry.status === "closed")).toBe(false);
    stream.close();
  });

  it("closes on a refusal no retry can clear, and retries one that may pass", async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: "x", message: null } }), { status: 503 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: "not_found", message: null } }), {
          status: 404,
          headers: { "X-Correlation-ID": "r" },
        }),
      );
    const { statuses } = follow();

    await vi.waitFor(() => expect(statuses.at(-1)?.status).toBe("closed"));

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(statuses.at(-1)?.error).toMatchObject({ kind: "http", code: "not_found", status: 404 });
  });

  it("closes when there is no session at all, without a request", async () => {
    const { statuses } = follow({ token: () => Promise.resolve(null) });

    await vi.waitFor(() => expect(statuses.at(-1)?.status).toBe("closed"));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(statuses.at(-1)?.error?.kind).toBe("signed_out");
  });

  it("stops for good when its owner closes it, and says nothing more, even from a read under way", async () => {
    const body = controllable();
    fetchMock.mockResolvedValueOnce(body.response());
    const { stream, statuses, events } = follow();
    await vi.waitFor(() => expect(statuses.at(-1)?.status).toBe("open"));

    // An event already on its way when the owner closes: its read resolves after the close.
    body.write("event: presence\nid: 9-0\ndata: late\n\n");
    stream.close();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(statuses.map((entry) => entry.status)).toEqual(["connecting", "open"]);
    expect(events).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("backs off a server that accepts the stream and drops it before saying anything", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.spyOn(Math, "random").mockReturnValue(1);
    fetchMock.mockImplementation(() => {
      const dropped = controllable();
      const response = dropped.response();
      dropped.end();
      return Promise.resolve(response);
    });
    const { stream } = follow();
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Waits of 1, 2 and 4 seconds: each drop counts, since none of them said anything.
    for (const [wait, calls] of [
      [1000, 2],
      [2000, 3],
      [4000, 4],
    ] as const) {
      await vi.advanceTimersByTimeAsync(wait - 1);
      expect(fetchMock).toHaveBeenCalledTimes(calls - 1);
      await vi.advanceTimersByTimeAsync(1);
      expect(fetchMock).toHaveBeenCalledTimes(calls);
    }
    stream.close();
  });

  it("keeps its resume point across a reconnection whose first event names no id", async () => {
    const first = controllable();
    const second = controllable();
    const third = controllable();
    fetchMock
      .mockResolvedValueOnce(first.response())
      .mockResolvedValueOnce(second.response())
      .mockResolvedValueOnce(third.response());
    const { stream, events } = follow();

    first.write("event: presence\nid: 4-0\ndata: a\n\n");
    await vi.waitFor(() => expect(events).toHaveLength(1));
    first.end();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    second.write("event: presence\ndata: b\n\n");
    await vi.waitFor(() => expect(events).toHaveLength(2));
    second.end();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));

    expect(events[1]?.lastEventId).toBe("4-0");
    expect(sent(2).get("Last-Event-ID")).toBe("4-0");
    stream.close();
  });
});

// ------------------------------------------------------------------------------- turns ---

function turn(target: () => StreamTarget | Promise<StreamTarget>) {
  const events: StreamEvent[] = [];
  const statuses: { status: StreamStatus; error: ApiError | null }[] = [];
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token-1"),
      refreshAccessToken: () => Promise.resolve("token-2"),
    },
    language: () => "en",
  });
  const stream = client.turnStream({
    target,
    onEvent: (event) => events.push(event),
    onStatus: (status, error) => statuses.push({ status, error }),
    isTerminal: (event) => event.event === "done",
  });
  return { stream, events, statuses };
}

describe("following a turn", () => {
  it("submits with its body and key, never Last-Event-ID, and finishes at the terminal event", async () => {
    const body = controllable();
    fetchMock.mockResolvedValueOnce(body.response());
    const { events, statuses } = turn(() => ({
      method: "POST",
      path: "/v1/threads/t/messages",
      body: { content: "Hello" },
      idempotencyKey: "key-1",
    }));

    body.write('event: delta\nid: 1-0\ndata: {"text":"Hi"}\n\nevent: done\nid: 2-0\ndata: {}\n\n');
    await vi.waitFor(() => expect(statuses.at(-1)?.status).toBe("closed"));

    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe('{"content":"Hello"}');
    expect(sent(0).get("Content-Type")).toBe("application/json");
    expect(sent(0).get("Idempotency-Key")).toBe("key-1");
    expect(sent(0).get("Last-Event-ID")).toBeNull();
    expect(events.map((event) => event.event)).toEqual(["delta", "done"]);
    expect(statuses.at(-1)).toEqual({ status: "closed", error: null });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("asks where to reconnect after a drop, and resumes a GET after the last id", async () => {
    const first = controllable();
    const second = controllable();
    fetchMock.mockResolvedValueOnce(first.response()).mockResolvedValueOnce(second.response());
    let reattach = false;
    const { stream, events } = turn(() =>
      reattach
        ? { method: "GET", path: "/v1/generations/g/stream" }
        : { method: "POST", path: "/v1/threads/t/messages", body: {}, idempotencyKey: "key-1" },
    );

    first.write('event: delta\nid: 5-0\ndata: {"text":"a"}\n\n');
    await vi.waitFor(() => expect(events).toHaveLength(1));
    reattach = true;
    first.break();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    expect(fetchMock.mock.calls[1]?.[0]).toBe("https://api.test/v1/generations/g/stream");
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe("GET");
    expect(sent(1).get("Last-Event-ID")).toBe("5-0");
    expect(sent(1).get("Idempotency-Key")).toBeNull();
    stream.close();
  });

  it("retries a target that could not be decided, and closes on one no retry can clear", async () => {
    const refusal = new ApiError("gone", { kind: "http", status: 404, retryable: false });
    let calls = 0;
    const { statuses } = turn(() => {
      calls += 1;
      if (calls === 1) {
        return Promise.reject(new ApiError("offline", { kind: "network", retryable: true }));
      }
      return Promise.reject(refusal);
    });

    await vi.waitFor(() => expect(statuses.at(-1)?.status).toBe("closed"));
    expect(statuses.map((entry) => entry.status)).toEqual(["connecting", "reconnecting", "closed"]);
    expect(statuses.at(-1)?.error).toBe(refusal);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
