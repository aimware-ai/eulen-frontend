import { useSyncExternalStore } from "react";

/**
 * Appearance and contrast on this device (docs/design/06-color.md: light, dark, and each with more
 * contrast). By default both follow the device (`prefers-color-scheme`, `prefers-contrast`), which the
 * color tokens read directly (`src/styles/tokens-color.css`). A choice made in Settings is stored in
 * this browser, shared by its tabs, and set on `<html>` as `data-appearance` and `data-contrast`, which
 * override the device. The boot script in `index.html` sets the same attributes before the first paint,
 * so no screen flashes in the wrong appearance (FRONTEND_TECH_STACK.md §7.2).
 */

export type Appearance = "light" | "dark" | "device";
export type Contrast = "standard" | "more" | "device";

export const APPEARANCE_KEY = "eulen.appearance";
export const CONTRAST_KEY = "eulen.contrast";

interface Setting {
  appearance: Appearance;
  contrast: Contrast;
}

type Listener = () => void;

function read(key: string, allowed: readonly string[]): string | null {
  try {
    const value = window.localStorage.getItem(key);
    return value !== null && allowed.includes(value) ? value : null;
  } catch {
    return null;
  }
}

function readSetting(): Setting {
  const appearance = read(APPEARANCE_KEY, ["light", "dark"]);
  const contrast = read(CONTRAST_KEY, ["standard", "more"]);
  return {
    appearance: appearance === "light" || appearance === "dark" ? appearance : "device",
    contrast: contrast === "standard" || contrast === "more" ? contrast : "device",
  };
}

let setting: Setting =
  typeof window === "undefined" ? { appearance: "device", contrast: "device" } : readSetting();
const listeners = new Set<Listener>();

function apply(): void {
  const root = document.documentElement;
  if (setting.appearance === "device") delete root.dataset["appearance"];
  else root.dataset["appearance"] = setting.appearance;
  if (setting.contrast === "device") delete root.dataset["contrast"];
  else root.dataset["contrast"] = setting.contrast;
  for (const listener of listeners) listener();
}

function store(key: string, value: string): void {
  try {
    if (value === "device") window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Not persisted where storage is unavailable; the choice still applies for this page.
  }
}

export function appearanceSetting(): Setting {
  return setting;
}

export function setAppearance(appearance: Appearance): void {
  setting = { ...setting, appearance };
  store(APPEARANCE_KEY, appearance);
  apply();
}

export function setContrast(contrast: Contrast): void {
  setting = { ...setting, contrast };
  store(CONTRAST_KEY, contrast);
  apply();
}

export function subscribeAppearance(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** This device's appearance and contrast choices, re-rendering when they change. */
export function useAppearanceSetting(): Setting {
  return useSyncExternalStore(subscribeAppearance, appearanceSetting, appearanceSetting);
}

/** Another tab changed a choice, or this site's storage was cleared (`key` is then `null`). */
function onStorage(event: StorageEvent) {
  if (event.key !== APPEARANCE_KEY && event.key !== CONTRAST_KEY && event.key !== null) return;
  setting = readSetting();
  apply();
}

if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
