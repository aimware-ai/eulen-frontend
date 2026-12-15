/**
 * Eulen's own "Reduce motion" setting (docs/design/09-motion.md §5, D10).
 *
 * Off by default, which means "follow the device": it can only add reduction, never force full motion
 * on a device that asks for less (`reduced-motion.ts` combines the two). Before sign-in, the
 * device-level value decides, stored in this browser and shared by its tabs. Once the signed-in
 * account's `reduce_motion` is known (from `GET /v1/me`), it decides instead, because the setting
 * follows the student across devices; signing out clears it, and the device value applies again.
 */

const DEVICE_KEY = "eulen.reduce-motion.device";
const ON = "on";
const OFF = "off";

type Listener = () => void;

function readDevice(): boolean {
  try {
    return window.localStorage.getItem(DEVICE_KEY) === ON;
  } catch {
    // Storage can be unavailable (a private window, blocked site data); the default applies.
    return false;
  }
}

let device = typeof window === "undefined" ? false : readDevice();
let account: boolean | null = null;
const listeners = new Set<Listener>();

function notify() {
  for (const listener of listeners) listener();
}

/** The value that applies now: the account's when it is known, otherwise this device's. */
export function reduceMotionSetting(): boolean {
  return account ?? device;
}

/** The device-level value, used before sign-in. */
export function deviceReduceMotion(): boolean {
  return device;
}

export function setDeviceReduceMotion(reduce: boolean): void {
  device = reduce;
  try {
    window.localStorage.setItem(DEVICE_KEY, reduce ? ON : OFF);
  } catch {
    // Not persisted where storage is unavailable; the value still applies for this page.
  }
  notify();
}

/**
 * The signed-in account's `reduce_motion`, as the backend returns it on `MeResponse`, or `null` when
 * no account is signed in. The sign-in layer calls this; it overrides the device value while set.
 */
export function setAccountReduceMotion(reduce: boolean | null): void {
  account = reduce;
  notify();
}

export function subscribeMotionPreference(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Another tab changed the device value, or cleared this site's storage (`key` is then `null`). */
function onStorage(event: StorageEvent) {
  if (event.key !== DEVICE_KEY && event.key !== null) return;
  device = event.newValue === ON;
  notify();
}

if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
