import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { waitUntil } from "./wait-until";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("waiting for a moment", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("waits for one further away than a single timer can reach", () => {
    const then = vi.fn<() => void>();
    waitUntil(new Date(Date.now() + 31 * DAY_MS), then);
    vi.advanceTimersByTime(31 * DAY_MS - 1);
    expect(then).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(then).toHaveBeenCalledOnce();
  });

  it("does not hold back one that has passed", () => {
    const then = vi.fn<() => void>();
    waitUntil(new Date(Date.now() - DAY_MS), then);
    vi.advanceTimersByTime(0);
    expect(then).toHaveBeenCalledOnce();
  });

  it("stops waiting when told to, however many timers it took", () => {
    const then = vi.fn<() => void>();
    const stop = waitUntil(new Date(Date.now() + 31 * DAY_MS), then);
    vi.advanceTimersByTime(30 * DAY_MS);
    stop();
    vi.advanceTimersByTime(2 * DAY_MS);
    expect(then).not.toHaveBeenCalled();
  });
});
