import { ApiError } from "../../lib/api";
import type { Me, ProfileChange } from "./api";

/**
 * The profile's fields as a form holds them (`ProfilePatch`): the text typed for each, and the role as
 * chosen ("" for none). Settings' profile and the studies nudge edit the same fields by the same rules.
 */
export interface ProfileFields {
  display_name: string;
  university: string;
  major: string;
  residence: string;
  role: "" | "student" | "teacher";
}

export function profileFieldsOf(me: Me): ProfileFields {
  return {
    display_name: me.display_name ?? "",
    university: me.university?.name ?? "",
    major: me.major?.name ?? "",
    residence: me.residence ?? "",
    role: me.role ?? "",
  };
}

/** What changed, as the backend takes it: trimmed text, and an emptied field cleared (`null`). */
export function profileChangeOf(before: ProfileFields, after: ProfileFields): ProfileChange {
  const change: ProfileChange = {};
  for (const key of ["display_name", "university", "major", "residence"] as const) {
    const value = after[key].trim();
    if (value !== before[key].trim()) change[key] = value === "" ? null : value;
  }
  if (after.role !== before.role) change.role = after.role === "" ? null : after.role;
  return change;
}

/**
 * The account as cached, with the profile's own fields taken from a profile edit's answer. Only those:
 * a preference saved meanwhile, in its own ordered writes, may be newer than this answer's copy of it.
 */
export function withProfile(current: Me | undefined, saved: Me): Me {
  return current === undefined
    ? saved
    : {
        ...current,
        display_name: saved.display_name,
        role: saved.role,
        university: saved.university,
        major: saved.major,
        residence: saved.residence,
      };
}

/**
 * A field the backend would not take (`422`, too long): said under the form, in its words where it gave
 * some, else `fallback`. Null for any other failure, which is the caller's to say.
 */
export function profileRefusal(error: unknown, fallback: string): string | null {
  if (error instanceof ApiError && error.status === 422) return error.serverMessage ?? fallback;
  return null;
}
