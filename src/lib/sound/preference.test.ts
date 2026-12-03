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

describe("sound preference", () => {
  it("is on by default on a device that has never chosen", async () => {
    const preference = await load();
    expect(preference.soundsEnabled()).toBe(true);
    expect(preference.deviceSoundsEnabled()).toBe(true);
  });

  it("remembers the device choice across page loads", async () => {
    const first = await load();
    first.setDeviceSoundsEnabled(false);
    const second = await load();
    expect(second.soundsEnabled()).toBe(false);
  });

  it("lets the signed-in account's value decide, and falls back to the device on sign-out", async () => {
    const preference = await load();
    preference.setDeviceSoundsEnabled(false);
    preference.setAccountSoundsEnabled(true);
    expect(preference.soundsEnabled()).toBe(true);
    expect(preference.deviceSoundsEnabled()).toBe(false);

    preference.setAccountSoundsEnabled(null);
    expect(preference.soundsEnabled()).toBe(false);
  });

  it("tells subscribers about every change, and stops after they unsubscribe", async () => {
    const preference = await load();
    const listener = vi.fn<() => void>();
    const unsubscribe = preference.subscribeSoundPreference(listener);
    preference.setDeviceSoundsEnabled(false);
    preference.setAccountSoundsEnabled(true);
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    preference.setDeviceSoundsEnabled(true);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("follows a change made in another tab", async () => {
    const preference = await load();
    window.dispatchEvent(
      new StorageEvent("storage", { key: "eulen.sounds.device", newValue: "off" }),
    );
    expect(preference.soundsEnabled()).toBe(false);
  });

  it("returns to the default when another tab clears this site's storage", async () => {
    const preference = await load();
    preference.setDeviceSoundsEnabled(false);
    window.dispatchEvent(new StorageEvent("storage", { key: null, newValue: null }));
    expect(preference.soundsEnabled()).toBe(true);
  });

  it("still works where storage is unavailable", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const preference = await load();
    expect(preference.soundsEnabled()).toBe(true);
    preference.setDeviceSoundsEnabled(false);
    expect(preference.soundsEnabled()).toBe(false);
  });
});
