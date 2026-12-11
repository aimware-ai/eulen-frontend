/**
 * An activation key the student brought, kept in this browser until it is used or set aside
 * (36-institution.md §6.2, I3): from a key link's fragment (`/key#<key>`), which never reaches a server,
 * or from sign-up's own field, so that an email confirmation or a Google or Facebook round trip does not
 * lose it. Kept for at most a day, and never logged. Whether it works is the backend's alone.
 *
 * **One person's key, on a computer others may use** (I17). A key typed at sign-up is bound to the
 * address typed with it; a key offered on `/activate` is bound to the account it was offered to. Another
 * account never sees either, and any session that ends or changes account on this browser forgets it.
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
  /** The address it was typed with at sign-up, lower case; null for a key a link brought. */
  email: string | null;
}

interface Kept extends WaitingKey {
  at: number;
  /** The account it was offered to; null until it is offered. */
  owner: string | null;
}

/** Where the key waits when storage is refused (private mode, quota): as long as this page lasts. */
let memory: Kept | null = null;

function isKept(value: unknown): value is Kept {
  if (typeof value !== "object" || value === null) return false;
  const key: unknown = Reflect.get(value, "key");
  const at: unknown = Reflect.get(value, "at");
  const offered: unknown = Reflect.get(value, "offered");
  const email: unknown = Reflect.get(value, "email");
  const owner: unknown = Reflect.get(value, "owner");
  return (
    typeof key === "string" &&
    key.length > 0 &&
    typeof at === "number" &&
    typeof offered === "boolean" &&
    (email === null || typeof email === "string") &&
    (owner === null || typeof owner === "string")
  );
}

function write(kept: Kept): void {
  try {
    window.localStorage.setItem(KEY_ENTRY, JSON.stringify(kept));
    memory = null;
  } catch {
    // Storage refused the write: the page's copy is the current one, and an older stored copy must
    // not outlive it (it would say "not offered" and send the student back to `/activate`).
    try {
      window.localStorage.removeItem(KEY_ENTRY);
    } catch {
      // Nothing can be removed either: the page's copy is read first below.
    }
    memory = kept;
  }
}

function read(now: number): Kept | null {
  let kept: Kept | null = memory;
  if (kept === null) {
    try {
      const raw = window.localStorage.getItem(KEY_ENTRY);
      if (raw !== null) {
        const parsed: unknown = JSON.parse(raw);
        kept = isKept(parsed) ? parsed : null;
        if (kept === null) forgetKey();
      }
    } catch {
      // Storage refused: nothing is kept.
    }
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
 * A key as typed, in the form the backend reads it (`eulen/accounts/institutions.py` `normalise_key`):
 * upper case, Latin digits, and only the characters a key is made of, a 32-symbol alphabet with no `0`,
 * `1`, `I` or `O`; everything else (spaces, dashes, a mistyped letter) is dropped, as the backend drops
 * it. Grouped in fives as keys are printed, so "Read as …" shows exactly what will be compared (I16).
 * Whether the key works is the backend's alone.
 */
export function normalizeKey(typed: string): string {
  const characters = latinDigits(typed.normalize("NFKC"))
    .toUpperCase()
    .replace(/[^ABCDEFGHJKLMNPQRSTUVWXYZ2-9]/g, "");
  return characters.match(/.{1,5}/g)?.join("-") ?? "";
}

/**
 * Keeps a key, the newest replacing any other; an empty one keeps nothing. `email` is the address typed
 * with it at sign-up, which only that account may use it from.
 */
export function keepKey(typed: string, now = Date.now(), email: string | null = null): void {
  const key = normalizeKey(typed);
  if (key === "") return;
  write({
    key,
    at: now,
    offered: false,
    email: email === null ? null : email.trim().toLowerCase(),
    owner: null,
  });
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

/** The key waiting in this browser, whoever it is for, or null: what sign-up, signed out, may show. */
export function waitingKey(now = Date.now()): WaitingKey | null {
  const kept = read(now);
  return kept === null ? null : { key: kept.key, offered: kept.offered, email: kept.email };
}

/**
 * The key waiting for this account, or null. A key offered to another account, or typed at sign-up with
 * another address, is someone else's: it is forgotten here, never shown. `email` is checked only where it
 * is known (the signed-in guard knows the account, not its address).
 */
export function keyFor(
  account: { userId: string; email?: string | undefined },
  now = Date.now(),
): WaitingKey | null {
  const kept = read(now);
  if (kept === null) return null;
  const otherOwner = kept.owner !== null && kept.owner !== account.userId;
  const otherAddress =
    kept.email !== null &&
    account.email !== undefined &&
    kept.email !== account.email.trim().toLowerCase();
  if (otherOwner || otherAddress) {
    forgetKey();
    return null;
  }
  return { key: kept.key, offered: kept.offered, email: kept.email };
}

/**
 * Whether the signed-in guard should send this address to `/activate` (I5): a key is waiting for this
 * account that has never been offered, and the student is not already there. Once offered, never again.
 */
export function shouldOfferKey(pathname: string, userId: string, now = Date.now()): boolean {
  const waiting = keyFor({ userId }, now);
  return waiting !== null && !waiting.offered && pathname !== "/activate";
}

/** The key was offered on `/activate` to this account: it is theirs, and the guard leaves it there. */
export function markKeyOffered(userId: string, now = Date.now()): void {
  const kept = read(now);
  if (kept !== null && (!kept.offered || kept.owner !== userId)) {
    write({ ...kept, offered: true, owner: userId });
  }
}

/** The key was used or set aside, or the session here ended: nothing is kept. */
export function forgetKey(): void {
  memory = null;
  try {
    window.localStorage.removeItem(KEY_ENTRY);
  } catch {
    // Nothing was kept there.
  }
}

type SessionLike =
  { status: "pending" } | { status: "signed_out" } | { status: "signed_in"; userId: string };

/**
 * Forgets the key whenever a session on this browser ends, for any reason, or turns into another
 * account's (I17): a key belongs to whoever brought it, never to the next person to sign in. Returns the
 * unsubscribe.
 */
export function forgetKeyWhenSessionEnds(session: {
  getState: () => SessionLike;
  subscribe: (listener: (state: SessionLike) => void) => () => void;
}): () => void {
  let previous = session.getState();
  return session.subscribe((state) => {
    const ended =
      previous.status === "signed_in" &&
      (state.status !== "signed_in" || state.userId !== previous.userId);
    previous = state;
    if (ended) forgetKey();
  });
}

/** The link an administrator may send: the app's key address, with the key in its fragment. */
export function keyLink(key: string, origin = window.location.origin): string {
  return `${origin}/key#${encodeURIComponent(key)}`;
}
