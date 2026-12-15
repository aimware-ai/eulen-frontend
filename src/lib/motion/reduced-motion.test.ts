import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Modules = {
  preference: typeof import("./preference");
  reduced: typeof import("./reduced-motion");
  config: (typeof import("motion"))["MotionGlobalConfig"];
};

/** The preference holds state, so each test loads fresh copies that share one preference. */
async function load(): Promise<Modules> {
  vi.resetModules();
  const preference = await import("./preference");
  const reduced = await import("./reduced-motion");
  const { MotionGlobalConfig } = await import("motion");
  return { preference, reduced, config: MotionGlobalConfig };
}

/** A device reduced-motion setting the test can change, like the system one. */
function fakeDevice(matches: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    matches,
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => query),
  );
  return {
    set(next: boolean) {
      query.matches = next;
      for (const listener of listeners) listener();
    },
  };
}

/** One running animation, finite or a loop, recording whether it was finished. */
function fakeAnimation(endTime: number, playState: AnimationPlayState = "running") {
  return {
    playState,
    effect: { getComputedTiming: () => ({ endTime }) },
    finish: vi.fn<() => void>(),
  };
}

let cleanup: (() => void) | undefined;

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup?.();
  cleanup = undefined;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.documentElement.removeAttribute("data-reduce-motion");
});

describe("applyReducedMotion", () => {
  it("writes the setting to <html> and follows it live, so components need not read it", async () => {
    const { preference, reduced, config } = await load();
    const root = document.documentElement;
    cleanup = reduced.applyReducedMotion();
    expect(root.hasAttribute("data-reduce-motion")).toBe(false);
    expect(reduced.prefersReducedMotion()).toBe(false);
    expect(config.skipAnimations).toBe(false);

    preference.setDeviceReduceMotion(true);
    expect(root.hasAttribute("data-reduce-motion")).toBe(true);
    expect(reduced.prefersReducedMotion()).toBe(true);
    expect(config.skipAnimations).toBe(true);

    preference.setAccountReduceMotion(false);
    expect(root.hasAttribute("data-reduce-motion")).toBe(false);
    expect(config.skipAnimations).toBe(false);
  });

  it("applies a setting stored before the page loaded, before anything renders", async () => {
    window.localStorage.setItem("eulen.reduce-motion.device", "on");
    const { reduced, config } = await load();
    cleanup = reduced.applyReducedMotion();
    expect(document.documentElement.hasAttribute("data-reduce-motion")).toBe(true);
    expect(config.skipAnimations).toBe(true);
  });

  it("treats motion as reduced when only the device asks, and the setting cannot undo that", async () => {
    const device = fakeDevice(true);
    const { reduced, config } = await load();
    cleanup = reduced.applyReducedMotion();
    expect(document.documentElement.hasAttribute("data-reduce-motion")).toBe(false);
    expect(reduced.prefersReducedMotion()).toBe(true);
    expect(config.skipAnimations).toBe(true);

    device.set(false);
    expect(reduced.prefersReducedMotion()).toBe(false);
    expect(config.skipAnimations).toBe(false);
  });

  it("settles running animations when motion becomes reduced, by the setting or the device", async () => {
    const device = fakeDevice(false);
    const { preference, reduced } = await load();
    const finite = fakeAnimation(320);
    const loop = fakeAnimation(Number.POSITIVE_INFINITY);
    const done = fakeAnimation(320, "finished");
    Object.defineProperty(document, "getAnimations", {
      value: () => [finite, loop, done],
      configurable: true,
    });
    try {
      cleanup = reduced.applyReducedMotion();
      expect(finite.finish).not.toHaveBeenCalled();

      preference.setDeviceReduceMotion(true);
      expect(finite.finish).toHaveBeenCalledTimes(1);
      expect(loop.finish).not.toHaveBeenCalled();
      expect(done.finish).not.toHaveBeenCalled();

      // Already reduced: the device joining in changes nothing that is running.
      device.set(true);
      expect(finite.finish).toHaveBeenCalledTimes(1);

      preference.setDeviceReduceMotion(false);
      device.set(false);
      device.set(true);
      expect(finite.finish).toHaveBeenCalledTimes(2);
    } finally {
      Reflect.deleteProperty(document, "getAnimations");
    }
  });

  it("keeps settling when one animation cannot finish", async () => {
    const { preference, reduced } = await load();
    const failing = fakeAnimation(200);
    failing.finish.mockImplementation(() => {
      throw new DOMException("cancelled", "InvalidStateError");
    });
    const next = fakeAnimation(200);
    Object.defineProperty(document, "getAnimations", {
      value: () => [failing, next],
      configurable: true,
    });
    try {
      cleanup = reduced.applyReducedMotion();
      preference.setDeviceReduceMotion(true);
      expect(next.finish).toHaveBeenCalledTimes(1);
    } finally {
      Reflect.deleteProperty(document, "getAnimations");
    }
  });

  it("stops following and clears what it set when cleaned up", async () => {
    const { preference, reduced, config } = await load();
    const stop = reduced.applyReducedMotion();
    preference.setDeviceReduceMotion(true);
    stop();
    expect(document.documentElement.hasAttribute("data-reduce-motion")).toBe(false);
    expect(config.skipAnimations).toBe(false);
    preference.setDeviceReduceMotion(false);
    preference.setDeviceReduceMotion(true);
    expect(document.documentElement.hasAttribute("data-reduce-motion")).toBe(false);
  });
});
