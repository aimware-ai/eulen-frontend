import type { IntlShape } from "react-intl";
import { ApiError } from "../../lib/api";
import type { MessageId } from "../../lib/i18n/messages";
import type { GroupRole } from "./api";

/** A role in words: what it allows, not the backend's name for it (24-study-groups.md G7). */
export function roleWords(role: GroupRole, intl: IntlShape): string {
  const ids: Record<GroupRole, MessageId> = {
    owner: "groups.role.owner",
    contributor: "groups.role.contributor",
    reader: "groups.role.reader",
  };
  return intl.formatMessage({ id: ids[role] });
}

/** A member's name as the group sees it, or the words for one who set none. */
export function memberName(name: string | null | undefined, intl: IntlShape): string {
  return name ?? intl.formatMessage({ id: "groups.member.unnamed" });
}

/** The backend's typed refusal, by its code. */
export function refusal(error: unknown, code: string): boolean {
  return error instanceof ApiError && error.code === code;
}

/** A group that is gone, or not the student's: the backend says so alike for each (G14). */
export function isGone(error: unknown): boolean {
  return error instanceof ApiError && (error.code === "not_found" || error.status === 404);
}

/** A member whose plan has paused study groups (§16.5's live gate). */
export function isPaused(error: unknown): boolean {
  return refusal(error, "not_entitled");
}

/** The backend's own words for a refusal, in the account's language, else the catalog's. */
export function refusalWords(error: unknown, fallback: string): string {
  return error instanceof ApiError && error.serverMessage !== null ? error.serverMessage : fallback;
}
