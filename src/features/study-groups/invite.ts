/**
 * The invite a student opened, kept in this browser until they join or refuse it (24-study-groups.md
 * G1): the link carries its token in the fragment, which never reaches a server, and signing in or up
 * on the way (an email confirmation opens a new tab) must not lose it. Kept for at most a week; the
 * backend's own expiry is what decides whether it still works.
 */

const INVITE_KEY = "eulen.invite";
const KEPT_MS = 7 * 24 * 60 * 60 * 1000;

interface Kept {
  token: string;
  at: number;
}

/** Where the invite waits when storage is refused (private mode, quota): as long as this page lasts. */
let memory: string | null = null;

function isKept(value: unknown): value is Kept {
  if (typeof value !== "object" || value === null) return false;
  const token: unknown = Reflect.get(value, "token");
  const at: unknown = Reflect.get(value, "at");
  return typeof token === "string" && token.length > 0 && typeof at === "number";
}

/** Keeps the invite from a link's fragment (`#<token>`), the newest one opened replacing any other. */
export function keepInvite(fragment: string, now = Date.now()): void {
  let token = fragment.replace(/^#/, "");
  try {
    token = decodeURIComponent(token);
  } catch {
    // A malformed escape: the characters as they are.
  }
  token = token.trim();
  if (token === "") return;
  try {
    window.localStorage.setItem(INVITE_KEY, JSON.stringify({ token, at: now } satisfies Kept));
  } catch {
    memory = token;
  }
}

/** The invite waiting to be answered, or null. */
export function waitingInvite(now = Date.now()): string | null {
  try {
    const raw = window.localStorage.getItem(INVITE_KEY);
    if (raw === null) return memory;
    const kept: unknown = JSON.parse(raw);
    if (!isKept(kept) || now - kept.at > KEPT_MS) {
      forgetInvite();
      return null;
    }
    return kept.token;
  } catch {
    return memory;
  }
}

/** The invite was used or refused: nothing is kept. */
export function forgetInvite(): void {
  memory = null;
  try {
    window.localStorage.removeItem(INVITE_KEY);
  } catch {
    // Nothing was kept there.
  }
}

/** The link an owner sends: the app's join address, with the token in its fragment. */
export function inviteLink(token: string, origin = window.location.origin): string {
  return `${origin}/join#${encodeURIComponent(token)}`;
}
