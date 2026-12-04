import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const monitoring = vi.hoisted(() => ({
  configureMonitoring: vi.fn<() => boolean>(() => true),
  captureEarlyError: vi.fn<(error: unknown) => void>(),
  sentrySink: vi.fn<() => (record: unknown) => void>(() => () => undefined),
  monitorRouter: vi.fn<(router: object) => void>(),
  resetMonitoringScope: vi.fn<() => void>(),
}));
vi.mock("./monitoring", () => monitoring);

const OPTIONS = {
  dsn: "https://key@sentry.example/1",
  environment: "test",
  release: "",
  tracesSampleRate: 0,
};

/** A fresh page: the logging facility and the first-screen signal both start unset. */
async function freshPage() {
  vi.resetModules();
  // LogTape keeps its configuration on the global object, across module copies.
  (await import("@logtape/logtape")).resetSync();
  const idle = await import("../idle");
  const log = await import("./log");
  log.configureLogging({ production: true, monitoring: OPTIONS });
  return { ...idle, ...log };
}

describe("when monitoring loads", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("requestIdleCallback", (run: () => void) => window.setTimeout(run, 1));
    vi.stubGlobal("cancelIdleCallback", (handle: number) => window.clearTimeout(handle));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (const mock of Object.values(monitoring)) mock.mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("waits 10 s after the first screen, out of the page's load", async () => {
    const { firstScreenShown } = await freshPage();
    firstScreenShown();
    await vi.advanceTimersByTimeAsync(9_000);
    expect(monitoring.configureMonitoring).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_100);
    expect(monitoring.configureMonitoring).toHaveBeenCalledOnce();
  });

  it("loads at once for a logged error, and hands it over", async () => {
    const { logger } = await freshPage();
    logger("test").error("Something failed");
    await vi.advanceTimersByTimeAsync(0);
    expect(monitoring.configureMonitoring).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(monitoring.configureMonitoring).toHaveBeenCalledOnce();
  });

  it("loads at once for an uncaught error, and hands it over", async () => {
    await freshPage();
    const thrown = new Error("uncaught");
    window.dispatchEvent(new ErrorEvent("error", { error: thrown }));
    await vi.advanceTimersByTimeAsync(0);
    expect(monitoring.captureEarlyError).toHaveBeenCalledWith(thrown);
  });

  it("does not load for warnings", async () => {
    const { logger } = await freshPage();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    logger("test").warn("Only a warning");
    await vi.advanceTimersByTimeAsync(1_000);
    expect(monitoring.configureMonitoring).not.toHaveBeenCalled();
  });
});
