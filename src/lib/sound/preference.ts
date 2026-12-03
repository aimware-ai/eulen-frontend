/**
 * Whether interface sounds play (docs/design/15-sound.md §5, D4).
 *
 * On by default. Before sign-in, the device-level value decides, stored in this browser and shared by
 * its tabs. Once the signed-in account's `sounds_enabled` is known (from `GET /v1/me`), it decides
 * instead, because the setting follows the student across devices; signing out clears it, and the
 * device value applies again.
 */

const DEVICE_KEY = "eulen.sounds.device";
const ON = "on";
const OFF = "off";

type Listener = () => void;

function readDevice(): boolean {
  try {
    return window.localStorage.getItem(DEVICE_KEY) !== OFF;
  } catch {
    // Storage can be unavailable (a private window, blocked site data); the default applies.
    return true;
  }
}

let device = typeof window === "undefined" ? true : readDevice();
let account: boolean | null = null;
const listeners = new Set<Listener>();

function notify() {
  for (const listener of listeners) listener();
}

/** The value that applies now: the account's when it is known, otherwise this device's. */
export function soundsEnabled(): boolean {
  return account ?? device;
}

/** The device-level value, used before sign-in. */
export function deviceSoundsEnabled(): boolean {
  return device;
}

export function setDeviceSoundsEnabled(enabled: boolean): void {
  device = enabled;
  try {
    window.localStorage.setItem(DEVICE_KEY, enabled ? ON : OFF);
  } catch {
    // Not persisted where storage is unavailable; the value still applies for this page.
  }
  notify();
}

/**
 * The signed-in account's `sounds_enabled`, as the backend returns it on `MeResponse`, or `null` when
 * no account is signed in. The sign-in layer calls this; it overrides the device value while set.
 */
export function setAccountSoundsEnabled(enabled: boolean | null): void {
  account = enabled;
  notify();
}

export function subscribeSoundPreference(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Another tab changed the device value, or cleared this site's storage (`key` is then `null`). */
function onStorage(event: StorageEvent) {
  if (event.key !== DEVICE_KEY && event.key !== null) return;
  device = event.newValue !== OFF;
  notify();
}

if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
