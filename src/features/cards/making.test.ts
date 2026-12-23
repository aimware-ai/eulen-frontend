import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, type ApiClient, type RequestOptions } from "../../lib/api";
import type { z } from "../../lib/api/zod";
import type { CardSet } from "./api";
import { createMakings, MAKING_PATIENCE_MS, stillMaking } from "./making";

const SET: CardSet = {
  id: "10000000-0000-4000-8000-000000000000",
  title: "Cell biology",
  kind: "flashcards",
  created_by: "generated",
  created_at: "2026-12-09T10:00:00Z",
  card_count: 10,
  due_count: 0,
  new_count: 10,
  next_due_at: null,
  last_reviewed_at: null,
  source: null,
  course_id: null,
};

const REQUEST = {
  source: "library_item" as const,
  source_id: "20000000-0000-4000-8000-000000000000",
  kind: "flashcards" as const,
  count: 10,
};

const busy = () =>
  new ApiError("busy", { kind: "http", status: 429, code: "too_many_actions", retryable: true });
const timedOut = () => new ApiError("timeout", { kind: "timeout", retryable: true });
const refused = () =>
  new ApiError("limit", { kind: "http", status: 429, code: "window_exhausted", retryable: false });

/** A client whose `request` answers each call with the next of `answers`, in order. */
function fakeClient(answer: () => Promise<unknown>) {
  const keys: (string | undefined)[] = [];
  let calls = 0;
  const client: ApiClient = {
    request: <Schema extends z.ZodType>(call: RequestOptions<Schema>) => {
      calls += 1;
      keys.push(call.idempotencyKey);
      return answer().then((body) => call.schema.parse(body));
    },
    requestPage: () => Promise.reject(new Error("unused")),
    requestBytes: () => Promise.reject(new Error("unused")),
    upload: () => Promise.reject(new Error("unused")),
    putToStorage: () => Promise.reject(new Error("unused")),
    readFromStorage: () => Promise.reject(new Error("unused")),
    readFileFromStorage: () => Promise.reject(new Error("unused")),
    stream: () => {
      throw new Error("unused");
    },
    turnStream: () => {
      throw new Error("unused");
    },
  };
  return { client, keys, calls: () => calls };
}

function clientAnswering(...answers: (CardSet | ApiError)[]) {
  return fakeClient(() => {
    const next = answers.shift() ?? refused();
    return next instanceof ApiError ? Promise.reject(next) : Promise.resolve(next);
  });
}

describe("making a set", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("treats only a timeout, a lost connection or the backend's claim as still at work", () => {
    expect(stillMaking(busy())).toBe(true);
    expect(stillMaking(timedOut())).toBe(true);
    expect(stillMaking(refused())).toBe(false);
    expect(stillMaking(new Error("x"))).toBe(false);
  });

  it("asks again with the same key until the set is there", async () => {
    const { client, keys } = clientAnswering(timedOut(), busy(), SET);
    const makings = createMakings({ client, queryClient: new QueryClient() });
    const onReady = vi.fn<(set: CardSet) => void>();
    const onFailed = vi.fn<(failure: unknown) => void>();
    makings.make(REQUEST, "Lecture 3", { onReady, onFailed });
    await vi.runAllTimersAsync();
    expect(onReady).toHaveBeenCalledWith(SET);
    expect(onFailed).not.toHaveBeenCalled();
    expect(keys).toHaveLength(3);
    expect(new Set(keys).size).toBe(1);
    expect(makings.store.getState().makings[0]).toMatchObject({ status: "ready", set: SET });
  });

  it("stops at a refusal, and a retry keeps the key", async () => {
    const { client, keys } = clientAnswering(refused(), SET);
    const makings = createMakings({ client, queryClient: new QueryClient() });
    const onReady = vi.fn<(set: CardSet) => void>();
    const onFailed = vi.fn<(failure: unknown) => void>();
    const id = makings.make(REQUEST, "Lecture 3", { onReady, onFailed });
    await vi.runAllTimersAsync();
    expect(onFailed).toHaveBeenCalledOnce();
    expect(makings.store.getState().makings[0]?.status).toBe("failed");
    makings.retry(id, { onReady, onFailed });
    await vi.runAllTimersAsync();
    expect(onReady).toHaveBeenCalledWith(SET);
    expect(keys[0]).toBe(keys[1]);
  });

  it("gives up once the backend's own claim would have lapsed", async () => {
    let clock = 0;
    const { client, calls } = fakeClient(() => {
      clock += MAKING_PATIENCE_MS;
      return Promise.reject(busy());
    });
    const makings = createMakings({
      client,
      queryClient: new QueryClient(),
      now: () => clock,
    });
    const onFailed = vi.fn<(failure: unknown) => void>();
    makings.make(REQUEST, "Lecture 3", { onReady: vi.fn<(set: CardSet) => void>(), onFailed });
    await vi.runAllTimersAsync();
    expect(calls()).toBe(1);
    expect(onFailed).toHaveBeenCalledOnce();
  });

  it("stops asking on sign-out", async () => {
    const { client, calls } = clientAnswering(busy(), busy(), SET);
    const makings = createMakings({ client, queryClient: new QueryClient() });
    const onReady = vi.fn<(set: CardSet) => void>();
    makings.make(REQUEST, "Lecture 3", { onReady, onFailed: vi.fn<(failure: unknown) => void>() });
    await Promise.resolve();
    makings.dispose();
    await vi.runAllTimersAsync();
    expect(onReady).not.toHaveBeenCalled();
    expect(calls()).toBeLessThan(3);
    expect(makings.store.getState().makings).toEqual([]);
  });
});
