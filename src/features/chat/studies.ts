import type { Me } from "../preferences";

/**
 * The studies nudge's memory on this device (20-chat.md §16; blueprint §5.3). The account has no
 * onboarding flag by design (eulen-backend `accounts/schemas.py`: absence is the onboarding surface), so
 * whether to offer is read from the profile's missing university or major, and only the student's own
 * answer to the offer is kept here, per account:
 * - `skipped`: "Skip for now" on the new chat's offer, so the new chat stops offering;
 * - `resurfaced`: the one second chance under an answer about a course (`course_context_missing`) has
 *   been shown, so nothing offers again, here or on the new chat;
 * - `answered`: the student saved their studies through the nudge (even one of the two), so it is
 *   never offered again.
 * Kept in this browser only: another browser offers once more, which is still one offer, never a nag.
 */
export type StudiesNudgeState = "skipped" | "resurfaced" | "answered";

const keyOf = (userId: string) => `eulen.studies-nudge.${userId}`;

/** Where the answer waits when storage is refused (private mode): as long as this page lasts. */
const memory = new Map<string, StudiesNudgeState>();

/** The student's answer to the offer on this device, or null if they have not given one. */
export function studiesNudgeState(userId: string): StudiesNudgeState | null {
  try {
    const raw = window.localStorage.getItem(keyOf(userId));
    if (raw === "skipped" || raw === "resurfaced" || raw === "answered") return raw;
    return memory.get(userId) ?? null;
  } catch {
    return memory.get(userId) ?? null;
  }
}

export function keepStudiesNudgeState(userId: string, state: StudiesNudgeState): void {
  memory.set(userId, state);
  try {
    window.localStorage.setItem(keyOf(userId), state);
  } catch {
    // Kept in memory for this page.
  }
}

/**
 * Whether Eulen is missing what it would use to find what fits the student's courses: the two fields the
 * backend's course nudge reads (`turn.nudge_applies`: university or major absent).
 */
export function missingStudies(me: Me): boolean {
  return me.university === null || me.major === null;
}
