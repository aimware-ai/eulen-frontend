import { ApiError } from "../../lib/api";
import type { Me, ProfileChange, ProfileField, Role } from "./api";

/**
 * The profile's fields as a form holds them (`ProfilePatch`): the text typed for the name and residence,
 * and the country, role, university, major and year as picked ("" for none). Setup and Settings' profile
 * edit the same fields by the same rules.
 */
export interface ProfileFields {
  display_name: string;
  residence: string;
  country: string;
  role: "" | Role;
  university_id: string;
  major_id: string;
  academic_year: string;
}

export function profileFieldsOf(me: Me): ProfileFields {
  return {
    display_name: me.display_name ?? "",
    residence: me.residence ?? "",
    country: me.country ?? "",
    role: me.role ?? "",
    university_id: me.university?.id ?? "",
    major_id: me.major?.id ?? "",
    academic_year: me.academic_year === null ? "" : String(me.academic_year),
  };
}

/** The years of study a student picks from (eulen-backend `ProfilePatch.academic_year`). */
export const ACADEMIC_YEARS = [1, 2, 3, 4, 5, 6] as const;

/** Whether a role has a major: a lecturer teaches courses, not one. */
export function hasMajor(role: ProfileFields["role"]): boolean {
  return role !== "lecturer";
}

/** Whether Courses are for this person: everyone but a researcher, whom the backend serves none (§5.5). */
export function usesCourses(me: Pick<Me, "role"> | undefined): boolean {
  return me !== undefined && me.role !== "researcher";
}

/** The fields with another country picked: its universities are others, so the studies go with it. */
export function withCountry(fields: ProfileFields, country: string): ProfileFields {
  return country === fields.country
    ? fields
    : { ...fields, country, university_id: "", major_id: "" };
}

/** The fields with another role picked: what that role does not have goes with it. */
export function withRole(fields: ProfileFields, role: Role): ProfileFields {
  return {
    ...fields,
    role,
    major_id: hasMajor(role) ? fields.major_id : "",
    academic_year: role === "student" ? fields.academic_year : "",
  };
}

/** The fields with another university picked: the major goes with it, as each university has its own. */
export function withUniversity(fields: ProfileFields, universityId: string): ProfileFields {
  return universityId === fields.university_id
    ? fields
    : { ...fields, university_id: universityId, major_id: "" };
}

/** What each role's profile must hold (eulen-backend `service.REQUIRED`), the country and role aside. */
const NEEDED: Record<Role, readonly ProfileField[]> = {
  student: ["university", "major", "academic_year"],
  lecturer: ["university"],
  researcher: [],
};

const HELD_IN: Record<ProfileField, keyof ProfileFields> = {
  country: "country",
  role: "role",
  university: "university_id",
  major: "major_id",
  academic_year: "academic_year",
};

/** What the fields still lack for their role, in the order setup asks it: a save is refused until none. */
export function missingFrom(fields: ProfileFields): ProfileField[] {
  const needed: ProfileField[] = ["country", "role"];
  if (fields.role !== "") needed.push(...NEEDED[fields.role]);
  return needed.filter((field) => fields[HELD_IN[field]] === "");
}

/** What changed, as the backend takes it: trimmed text, and an emptied field cleared (`null`). */
export function profileChangeOf(before: ProfileFields, after: ProfileFields): ProfileChange {
  const change: ProfileChange = {};
  for (const key of [
    "display_name",
    "residence",
    "country",
    "university_id",
    "major_id",
  ] as const) {
    const value = after[key].trim();
    if (value !== before[key].trim()) change[key] = value === "" ? null : value;
  }
  if (after.role !== before.role) change.role = after.role === "" ? null : after.role;
  if (after.academic_year !== before.academic_year) {
    change.academic_year = after.academic_year === "" ? null : Number(after.academic_year);
  }
  return change;
}

/** Whether a change moves what the account is shown of the catalogue: its own courses above all. */
export function changesStudies(change: ProfileChange): boolean {
  return (
    "country" in change || "role" in change || "university_id" in change || "major_id" in change
  );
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
        residence: saved.residence,
        country: saved.country,
        university: saved.university,
        major: saved.major,
        academic_year: saved.academic_year,
        profile_missing: saved.profile_missing,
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
