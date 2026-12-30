import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./errors";
import { isStillAtWork, untilAnswered } from "./untilAnswered";

const busy = () =>
  new ApiError("busy", { kind: "http", status: 429, code: "too_many_actions", retryable: false });
const timedOut = () => new ApiError("timeout", { kind: "timeout", retryable: true });
const refused = () =>
  new ApiError("limit", { kind: "http", status: 429, code: "window_exhausted", retryable: false });

function answering(...answers: (string | ApiError)[]) {
  return vi.fn<() => Promise<string>>(() => {
    const next = answers.shift() ?? refused();
    return next instanceof ApiError ? Promise.reject(next) : Promise.resolve(next);
  });
}

describe("asking until there is an answer", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("counts only a time limit and the backend's own word as still at work", () => {
    expect(isStillAtWork(busy())).toBe(true);
    expect(isStillAtWork(timedOut())).toBe(true);
    expect(isStillAtWork(refused())).toBe(false);
    expect(isStillAtWork(new ApiError("offline", { kind: "network", retryable: true }))).toBe(
      false,
    );
    expect(isStillAtWork(new Error("x"))).toBe(false);
  });

  it("asks again until it is there, telling of each wait", async () => {
    const send = answering(timedOut(), busy(), "feedback");
    const onWaiting = vi.fn<() => void>();
    const answer = untilAnswered(send, { patienceMs: 60_000, onWaiting });
    await vi.runAllTimersAsync();
    await expect(answer).resolves.toBe("feedback");
    expect(send).toHaveBeenCalledTimes(3);
    expect(onWaiting).toHaveBeenCalledTimes(2);
  });

  it("stops at a refusal", async () => {
    const send = answering(refused(), "feedback");
    await expect(untilAnswered(send, { patienceMs: 60_000 })).rejects.toMatchObject({
      code: "window_exhausted",
    });
    expect(send).toHaveBeenCalledOnce();
  });

  it("gives up with the last failure once its patience is spent", async () => {
    const send = vi.fn<() => Promise<string>>(() => Promise.reject(busy()));
    const failure = untilAnswered(send, { patienceMs: 20_000 }).catch((error: unknown) => error);
    await vi.runAllTimersAsync();
    await expect(failure).resolves.toMatchObject({ code: "too_many_actions" });
    // At 0, 2, 6, 14 and 24 seconds.
    expect(send).toHaveBeenCalledTimes(5);
  });

  it("stops waiting as soon as it is aborted", async () => {
    const controller = new AbortController();
    const send = answering(busy(), "feedback");
    const failure = untilAnswered(send, { patienceMs: 60_000, signal: controller.signal }).catch(
      (error: unknown) => error,
    );
    await vi.advanceTimersByTimeAsync(500);
    controller.abort();
    await expect(failure).resolves.toMatchObject({ name: "AbortError" });
    expect(send).toHaveBeenCalledOnce();
  });
});
