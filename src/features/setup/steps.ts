import type { ProfileField } from "../preferences/api";
import { missingFrom, type ProfileFields } from "../preferences/profile";

/** One question of setup (47-setup.md §3), in the order they are asked. */
export const STEPS = [
  "country",
  "language",
  "theme",
  "name",
  "role",
  "university",
  "major",
  "academic_year",
] as const;
export type Step = (typeof STEPS)[number];

/**
 * What each role is asked of its studies: a researcher may answer or leave them out. A university that is
 * not listed has no majors to pick from, so a student who says so goes on to the year.
 */
function studiesAsked(fields: ProfileFields): readonly Step[] {
  if (fields.role === "") return [];
  if (fields.role === "student") {
    return fields.university_unlisted
      ? ["university", "academic_year"]
      : ["university", "major", "academic_year"];
  }
  if (fields.role === "lecturer") return ["university"];
  // A major is one of a university's, so without the university there is none to ask a researcher for.
  return fields.university_id === "" ? ["university"] : ["university", "major"];
}

/**
 * The questions for this person, as they stand. Someone new is asked all of them; someone whose profile
 * lacks something its role now needs (`missing`, as the backend lists it) is asked for that alone, and
 * for anything an answer here leaves missing.
 */
export function stepsFor(fields: ProfileFields, missing: readonly ProfileField[]): Step[] {
  const asked: ReadonlySet<Step> = new Set<Step>(
    missing.includes("role")
      ? ["country", "language", "theme", "name", "role", ...studiesAsked(fields)]
      : [...missing, ...missingFrom(fields)],
  );
  return STEPS.filter(
    (step) => asked.has(step) && !(step === "major" && fields.university_unlisted),
  );
}

/** Whether a question can be left unanswered: the name always, and a researcher's studies. */
export function optional(step: Step, fields: ProfileFields): boolean {
  return (
    step === "name" || (fields.role === "researcher" && (step === "university" || step === "major"))
  );
}
