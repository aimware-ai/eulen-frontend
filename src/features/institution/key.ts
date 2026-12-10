/**
 * An activation key the student brought, kept in this browser until it is used or set aside
 * (36-institution.md §6.2, I3): from a key link's fragment (`/key#<key>`), which never reaches a server,
 * or from sign-up's own field, so that an email confirmation or a Google or Facebook round trip does not
 * lose it. Kept for at most a day, and never logged. Whether it works is the backend's alone.
 *
 * This module loads with the route tree (the `/key` route and the signed-in guard read it), so it stays
 * small and imports nothing.
 */

const KEY_ENTRY = "eulen.activation-key";
/** An email confirmation's own life: a key left on a shared computer should not outlast the visit long. */
const KEPT_MS = 24 * 60 * 60 * 1000;

export interface WaitingKey {
  key: string;
  /** Whether the signed-in guard has already offered it on `/activate` (I5): it never does twice. */
  offered: boolean;
}

interface Kept extends WaitingKey {
  at: number;
}

/** Where the key waits when storage is refused (private mode, quota): as long as this page lasts. */
let memory: Kept | null = null;

function isKept(value: unknown): value is Kept {
  if (typeof value !== "object" || value === null) return false;
  const key: unknown = Reflect.get(value, "key");
  const at: unknown = Reflect.get(value, "at");
  const offered: unknown = Reflect.get(value, "offered");
  return (
    typeof key === "string" &&
    key.length > 0 &&
    typeof at === "number" &&
    typeof offered === "boolean"
  );
}

function write(kept: Kept): void {
  try {
    window.localStorage.setItem(KEY_ENTRY, JSON.stringify(kept));
    memory = null;
  } catch {
    memory = kept;
  }
}

function read(now: number): Kept | null {
  let kept: Kept | null = memory;
  try {
    const raw = window.localStorage.getItem(KEY_ENTRY);
    if (raw !== null) {
      const parsed: unknown = JSON.parse(raw);
      kept = isKept(parsed) ? parsed : null;
      if (kept === null) forgetKey();
    }
  } catch {
    // Storage refused: the page's own copy, if any.
  }
  if (kept !== null && (now - kept.at > KEPT_MS || now < kept.at)) {
    forgetKey();
    return null;
  }
  return kept;
}

/** Arabic-Indic (U+0660–0669) and Extended Arabic-Indic (U+06F0–06F9) digits, as Latin digits. */
function latinDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (digit) => String((digit.codePointAt(0) ?? 0) % 16));
}

/**
 * A key as typed, in the form it is sent and shown: upper case, Latin digits, with every space, dash and
 * other separator dropped, then grouped in fives (I16). Presentation only: the backend normalizes again
 * and alone decides whether the key works.
 */
export function normalizeKey(typed: string): string {
  const characters = latinDigits(typed.normalize("NFKC"))
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return characters.match(/.{1,5}/g)?.join("-") ?? "";
}

/** Keeps a key, the newest replacing any other; an empty one keeps nothing. */
export function keepKey(typed: string, now = Date.now()): void {
  const key = normalizeKey(typed);
  if (key === "") return;
  write({ key, at: now, offered: false });
}

/** Keeps the key a link carries in its fragment (`#<key>`). */
export function keepKeyFromFragment(fragment: string, now = Date.now()): void {
  let typed: string;
  try {
    typed = decodeURIComponent(fragment.replace(/^#/, ""));
  } catch {
    // A malformed escape: the characters as they are.
    typed = fragment.replace(/^#/, "");
  }
  keepKey(typed, now);
}

/** The key waiting in this browser, or null. */
export function waitingKey(now = Date.now()): WaitingKey | null {
  const kept = read(now);
  return kept === null ? null : { key: kept.key, offered: kept.offered };
}

/**
 * Whether the signed-in guard should send this address to `/activate` (I5): a key is waiting that has
 * never been offered, and the student is not already there. Once offered, never again for that key.
 */
export function shouldOfferKey(pathname: string, now = Date.now()): boolean {
  const waiting = waitingKey(now);
  return waiting !== null && !waiting.offered && pathname !== "/activate";
}

/** The key has been offered on `/activate`: the signed-in guard leaves it there from now on. */
export function markKeyOffered(now = Date.now()): void {
  const kept = read(now);
  if (kept !== null && !kept.offered) write({ ...kept, offered: true });
}

/** The key was used or set aside, or the account signed out here: nothing is kept. */
export function forgetKey(): void {
  memory = null;
  try {
    window.localStorage.removeItem(KEY_ENTRY);
  } catch {
    // Nothing was kept there.
  }
}

/** The link an administrator may send: the app's key address, with the key in its fragment. */
export function keyLink(key: string, origin = window.location.origin): string {
  return `${origin}/key#${encodeURIComponent(key)}`;
}
