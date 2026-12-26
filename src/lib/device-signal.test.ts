import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEVICE_SIGNAL_LIMIT_MS } from "./device-signal";

const loadSources = vi.fn<(...options: unknown[]) => () => Promise<unknown>>();
vi.mock("@fingerprintjs/fingerprintjs", () => ({
  hashComponents: (components: unknown) => `hash of ${JSON.stringify(components)}`,
  loadSources,
  prepareForSources: () => Promise.resolve(),
  sources: "every source",
}));

/** The module as a page just loaded has it: nothing read yet. */
async function onThisPage() {
  vi.resetModules();
  return (await import("./device-signal")).deviceSignal;
}

beforeEach(() => loadSources.mockReset());

describe("the device signal", () => {
  it("is read once per page, without what the content policy refuses", async () => {
    loadSources.mockReturnValue(() => Promise.resolve({ fonts: 3 }));
    const deviceSignal = await onThisPage();
    expect(await deviceSignal()).toBe('hash of {"fonts":3}');
    expect(await deviceSignal()).toBe('hash of {"fonts":3}');
    expect(loadSources.mock.calls).toEqual([
      ["every source", { cache: {}, debug: false }, ["domBlockers", "fontPreferences"]],
    ]);
  });

  it("is none where it cannot be read", async () => {
    loadSources.mockReturnValue(() => Promise.reject(new Error("refused")));
    expect(await (await onThisPage())()).toBeNull();
  });

  it("is none where reading it takes too long", async () => {
    loadSources.mockReturnValue(() => new Promise(() => {}));
    const deviceSignal = await onThisPage();
    vi.useFakeTimers();
    try {
      const read = deviceSignal();
      await vi.advanceTimersByTimeAsync(DEVICE_SIGNAL_LIMIT_MS);
      expect(await read).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
