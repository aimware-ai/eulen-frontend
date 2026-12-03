import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type PreferenceModule = typeof import("./preference");

/** The preference module holds state, so each test loads a fresh copy. */
async function load(): Promise<PreferenceModule> {
  vi.resetModules();
  return import("./preference");
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("reduce-motion preference", () => {
  it("is off by default on a device that has never chosen, so the device decides", async () => {
    const preference = await load();
    expect(preference.reduceMotionSetting()).toBe(false);
    expect(preference.deviceReduceMotion()).toBe(false);
  });

  it("remembers the device choice across page loads", async () => {
    const first = await load();
    first.setDeviceReduceMotion(true);
    const second = await load();
    expect(second.reduceMotionSetting()).toBe(true);
  });

  it("lets the signed-in account's value decide, and falls back to the device on sign-out", async () => {
    const preference = await load();
    preference.setDeviceReduceMotion(true);
    preference.setAccountReduceMotion(false);
    expect(preference.reduceMotionSetting()).toBe(false);
    expect(preference.deviceReduceMotion()).toBe(true);

    preference.setAccountReduceMotion(null);
    expect(preference.reduceMotionSetting()).toBe(true);
  });

  it("tells subscribers about every change, and stops after they unsubscribe", async () => {
    const preference = await load();
    const listener = vi.fn<() => void>();
    const unsubscribe = preference.subscribeMotionPreference(listener);
    preference.setDeviceReduceMotion(true);
    preference.setAccountReduceMotion(false);
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    preference.setDeviceReduceMotion(false);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("follows a change made in another tab, and ignores other keys", async () => {
    const preference = await load();
    const listener = vi.fn<() => void>();
    preference.subscribeMotionPreference(listener);
    window.dispatchEvent(
      new StorageEvent("storage", { key: "eulen.sounds.device", newValue: "off" }),
    );
    expect(listener).not.toHaveBeenCalled();

    window.dispatchEvent(
      new StorageEvent("storage", { key: "eulen.reduce-motion.device", newValue: "on" }),
    );
    expect(preference.reduceMotionSetting()).toBe(true);
    window.dispatchEvent(
      new StorageEvent("storage", { key: "eulen.reduce-motion.device", newValue: null }),
    );
    expect(preference.reduceMotionSetting()).toBe(false);
  });

  it("returns to the default when another tab clears this site's storage", async () => {
    const preference = await load();
    preference.setDeviceReduceMotion(true);
    window.dispatchEvent(new StorageEvent("storage", { key: null, newValue: null }));
    expect(preference.reduceMotionSetting()).toBe(false);
  });

  it("still works where storage is unavailable", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const preference = await load();
    expect(preference.reduceMotionSetting()).toBe(false);
    preference.setDeviceReduceMotion(true);
    expect(preference.reduceMotionSetting()).toBe(true);
  });
});
