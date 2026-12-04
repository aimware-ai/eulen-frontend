import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The first screen is shown once per page; each test takes a fresh copy of the module, as a fresh page would.
async function freshIdle() {
  vi.resetModules();
  return import("./idle");
}

describe("whenIdle", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // jsdom has no idle callbacks; a timer stands in for the first idle period.
    vi.stubGlobal("requestIdleCallback", (run: () => void) => window.setTimeout(run, 1));
    vi.stubGlobal("cancelIdleCallback", (handle: number) => window.clearTimeout(handle));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("waits for the first screen after load, then for an idle period", async () => {
    const { whenIdle, firstScreenShown } = await freshIdle();
    const task = vi.fn<() => void>();
    whenIdle(task);
    await vi.advanceTimersByTimeAsync(1000);
    expect(task).not.toHaveBeenCalled();
    firstScreenShown();
    expect(task).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(task).toHaveBeenCalledOnce();
  });

  it("runs soon when the first screen is already shown", async () => {
    const { whenIdle, firstScreenShown } = await freshIdle();
    firstScreenShown();
    const task = vi.fn<() => void>();
    whenIdle(task);
    await vi.advanceTimersByTimeAsync(1);
    expect(task).toHaveBeenCalledOnce();
  });

  it("runs anyway 5 s after load when no first screen renders, and only once", async () => {
    const { whenIdle, firstScreenShown } = await freshIdle();
    const task = vi.fn<() => void>();
    whenIdle(task);
    await vi.advanceTimersByTimeAsync(4999);
    expect(task).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2);
    expect(task).toHaveBeenCalledOnce();
    firstScreenShown();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(task).toHaveBeenCalledOnce();
  });

  it("never runs a cancelled task, waiting or scheduled", async () => {
    const { whenIdle, firstScreenShown } = await freshIdle();
    const waiting = vi.fn<() => void>();
    const scheduled = vi.fn<() => void>();
    whenIdle(waiting)();
    const cancelScheduled = whenIdle(scheduled);
    firstScreenShown();
    cancelScheduled();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(waiting).not.toHaveBeenCalled();
    expect(scheduled).not.toHaveBeenCalled();
  });

  it("waits for the page's load event first", async () => {
    const { whenIdle, firstScreenShown } = await freshIdle();
    const readyState = vi.spyOn(document, "readyState", "get").mockReturnValue("interactive");
    const task = vi.fn<() => void>();
    whenIdle(task);
    firstScreenShown();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(task).not.toHaveBeenCalled();
    readyState.mockRestore();
    window.dispatchEvent(new Event("load"));
    await vi.advanceTimersByTimeAsync(1);
    expect(task).toHaveBeenCalledOnce();
  });
});
