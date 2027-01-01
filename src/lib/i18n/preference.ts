import { useSyncExternalStore } from "react";
import { LOCALES, type Locale } from "./locales";

/**
 * The interface language (FRONTEND_TECH_STACK.md §5, §7.2).
 *
 * Before sign-in, this device's choice decides, stored in this browser and shared by its tabs. An
 * address with `?lang=` (a link from the marketing site) makes that choice. With no choice yet, the browser's preferred languages pick English or Arabic. Once the signed-in account's
 * `preferred_language` is known (from `GET /v1/me`), it decides instead, because the backend writes
 * every email and message in it; the device keeps it too, so the next visit opens in it before
 * anything loads. The boot script in `index.html` makes the same choice before the first paint
 * (`boot.test.ts` holds the two to the same answers).
 */

export const LOCALE_KEY = "eulen.locale";

type Listener = () => void;

function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "ar";
}

/** The browser's first preferred language that Eulen has, or English. */
export function browserLocale(languages: readonly string[] = navigator.languages): Locale {
  for (const language of languages) {
    const primary = language.toLowerCase().split("-")[0];
    if (isLocale(primary)) return primary;
  }
  return "en";
}

/** The addresses opened from outside the app in a chosen language, by the marketing site (sign-in and
 * sign-up) or the iOS app (the security check): only these read `?lang=`. */
const FROM_OUTSIDE = /^\/(?:sign-(?:in|up)|security-check)\/?$/;

/**
 * The language a link from the marketing site asks for with `?lang=` (`en` or `ar`), or null: the
 * site's links to sign-in and sign-up carry the language the visitor was reading it in
 * (38-site-structure.md Q8), so sign-up and everything after it open in that language; the iOS app
 * names its own on the security check. It is taken as
 * this device's choice. No other address is read (the design playground's pages use `?lang=` for their
 * own switch); the boot script in `index.html` also takes it out of the address.
 */
export function addressLocale(
  search: string = window.location.search,
  path: string = window.location.pathname,
): Locale | null {
  if (!FROM_OUTSIDE.test(path)) return null;
  const asked = new URLSearchParams(search).get("lang");
  return isLocale(asked) ? asked : null;
}

function readDevice(): Locale {
  const asked = addressLocale();
  if (asked !== null) {
    writeDevice(asked);
    return asked;
  }
  try {
    const stored = window.localStorage.getItem(LOCALE_KEY);
    if (isLocale(stored)) return stored;
  } catch {
    // Storage can be unavailable (a private window, blocked site data); the browser's languages apply.
  }
  return browserLocale();
}

function writeDevice(locale: Locale): void {
  try {
    window.localStorage.setItem(LOCALE_KEY, locale);
  } catch {
    // Not persisted where storage is unavailable; the value still applies for this page.
  }
}

let device: Locale = typeof window === "undefined" ? "en" : readDevice();
let account: Locale | null = null;
const listeners = new Set<Listener>();

/** The language that applies now: the account's when it is known, otherwise this device's. */
export function currentLocale(): Locale {
  return account ?? device;
}

function apply(): void {
  const { lang, dir } = LOCALES[currentLocale()];
  const root = document.documentElement;
  root.lang = lang;
  root.dir = dir;
  for (const listener of listeners) listener();
}

/** Chooses this device's language, before sign-in or for a device without an account. */
export function setDeviceLocale(locale: Locale): void {
  device = locale;
  writeDevice(locale);
  apply();
}

/**
 * The signed-in account's `preferred_language`, or `null` at sign-out. The sign-in layer calls this; it
 * overrides the device value while set, and becomes the device's value for the next visit.
 */
export function setAccountLocale(locale: Locale | null): void {
  account = locale;
  if (locale !== null) {
    device = locale;
    writeDevice(locale);
  }
  apply();
}

export function subscribeLocale(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The interface language, re-rendering when it changes. */
export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, currentLocale, () => "en");
}

/** Another tab chose a language, or this site's storage was cleared (`key` is then `null`). */
function onStorage(event: StorageEvent) {
  if (event.key !== LOCALE_KEY && event.key !== null) return;
  const next = isLocale(event.newValue) ? event.newValue : browserLocale();
  if (next === device) return;
  device = next;
  apply();
}

if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
