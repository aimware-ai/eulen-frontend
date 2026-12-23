import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";
import type { Locale } from "../../lib/i18n/locales";

/**
 * The academic catalogue, as `eulen-backend` serves it (`eulen/accounts/catalogue_router.py`; 46-courses.md):
 * the universities a student picks from, the majors each offers, and the courses of each. Every entry
 * comes from the founders' curated data; the client shows it and invents none.
 */

const countrySchema = z.object({ code: z.string(), name_en: z.string(), name_ar: z.string() });
export type CatalogueCountry = z.output<typeof countrySchema>;

const universitySchema = z.object({
  id: z.uuid(),
  name_en: z.string(),
  name_ar: z.string(),
  /** The key of its logo among the ones the app ships (`public/universities`), or null for none. */
  logo: z.string().nullable().default(null),
  /** What else it is known by, such as its abbreviation: a picker finds it by these too. */
  aliases: z.array(z.string()).default([]),
});
export type CatalogueUniversity = z.output<typeof universitySchema>;

const majorSchema = z.object({
  id: z.uuid(),
  name_en: z.string(),
  name_ar: z.string(),
  faculty_en: z.string().nullable().default(null),
  faculty_ar: z.string().nullable().default(null),
});
export type CatalogueMajor = z.output<typeof majorSchema>;

export const courseSchema = z.object({
  id: z.uuid(),
  code: z.string().nullable().default(null),
  name_en: z.string(),
  name_ar: z.string(),
  credit_hours: z.number().nullable().default(null),
  university: universitySchema,
  /** Taken out of the catalogue: still opens, with what was filed under it, and is offered nowhere. */
  withdrawn: z.boolean().default(false),
});
export type Course = z.output<typeof courseSchema>;

const plannedSchema = z.object({
  course: courseSchema,
  year: z.number().int().nullable().default(null),
  semester: z.number().int().nullable().default(null),
  /** Whether the plan lets the student choose it; null where the plan does not say. */
  elective: z.boolean().nullable().default(null),
});
export type PlannedCourse = z.output<typeof plannedSchema>;

/** What the university publishes about one course; each part is there only where it does. */
const outlineSchema = z.object({
  description_en: z.string().nullable().default(null),
  description_ar: z.string().nullable().default(null),
  topics: z.array(z.string()).default([]),
  outcomes: z.array(z.string()).default([]),
  textbooks: z.array(z.string()).default([]),
  // A decimal, which the backend writes as a string.
  assessment: z.array(z.object({ name: z.string(), percent: z.coerce.number() })).default([]),
  source_url: z.string().nullable().default(null),
});
export type CourseOutline = z.output<typeof outlineSchema>;

/** One course with all its university says of it; a prerequisite the catalogue lacks is only a code. */
const courseDetailSchema = courseSchema.extend({
  prerequisites: z
    .array(
      z.object({
        id: z.uuid().nullable(),
        code: z.string().nullable(),
        name_en: z.string().nullable(),
        name_ar: z.string().nullable(),
      }),
    )
    .default([]),
  outline: outlineSchema.nullable().default(null),
});
export type CourseDetail = z.output<typeof courseDetailSchema>;

/** The language the catalogue's names are shown in: the language the page is drawn in. */
export function languageOf(intl: { locale: string }): Locale {
  return intl.locale.startsWith("ar") ? "ar" : "en";
}

/** An entry's name in the interface language; the other language's name is what it is also found by. */
export function nameIn(locale: Locale, entry: { name_en: string; name_ar: string }): string {
  return locale === "ar" ? entry.name_ar : entry.name_en;
}

export function otherName(locale: Locale, entry: { name_en: string; name_ar: string }): string {
  return locale === "ar" ? entry.name_en : entry.name_ar;
}

/** What names a course and tells it from another: all a list, a switcher or a picker needs of it. */
export type CourseRef = Pick<Course, "id" | "code" | "name_en" | "name_ar">;

/** A course as one line: its name, then its code where it has one. */
export function courseLabel(locale: Locale, course: CourseRef): string {
  const name = nameIn(locale, course);
  return course.code === null ? name : `${name} · ${course.code}`;
}

/** The backend's bound on one search (`catalogue.MAX_SEARCH_RESULTS`). */
export const SEARCH_LIMIT = 50;

const opt = (signal: AbortSignal | undefined) => (signal === undefined ? {} : { signal });

export function fetchCountries(client: ApiClient, signal?: AbortSignal) {
  return client.request({
    method: "GET",
    path: "/v1/catalogue/countries",
    schema: z.array(countrySchema),
    ...opt(signal),
  });
}

/** One country's universities. */
export function fetchUniversities(client: ApiClient, country: string, signal?: AbortSignal) {
  return client.request({
    method: "GET",
    path: `/v1/catalogue/universities?country=${encodeURIComponent(country)}`,
    schema: z.array(universitySchema),
    ...opt(signal),
  });
}

export function fetchMajors(client: ApiClient, universityId: string, signal?: AbortSignal) {
  return client.request({
    method: "GET",
    path: `/v1/catalogue/universities/${encodeURIComponent(universityId)}/majors`,
    schema: z.array(majorSchema),
    ...opt(signal),
  });
}

/** The study plan of the student's own university and major, in plan order; empty until both are picked. */
export function fetchMyCourses(client: ApiClient, signal?: AbortSignal) {
  return client.request({
    method: "GET",
    path: "/v1/courses/mine",
    schema: z.array(plannedSchema),
    ...opt(signal),
  });
}

/**
 * Courses whose names or code hold every word of `query`, in either language, from one university or,
 * with none named, from any.
 */
export function searchCourses(
  client: ApiClient,
  query: string,
  universityId: string | null,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ q: query, limit: String(SEARCH_LIMIT) });
  if (universityId !== null) params.set("university_id", universityId);
  return client.request({
    method: "GET",
    path: `/v1/courses?${params.toString()}`,
    schema: z.array(courseSchema),
    ...opt(signal),
  });
}

export function fetchCourse(client: ApiClient, id: string, signal?: AbortSignal) {
  return client.request({
    method: "GET",
    path: `/v1/courses/${encodeURIComponent(id)}`,
    schema: courseDetailSchema,
    ...opt(signal),
  });
}

/** A course the person has worked on, and when they last did (`eulen/retention/router.py`). */
const activeCourseSchema = z.object({
  course: courseSchema.pick({ id: true, code: true, name_en: true, name_ar: true }),
  last_activity_at: z.iso.datetime({ offset: true }),
});
export type ActiveCourse = z.output<typeof activeCourseSchema>;

/** The courses the person has worked on lately, the latest first: read from what they did, never set up. */
export function fetchActiveCourses(client: ApiClient, signal?: AbortSignal) {
  return client.request({
    method: "GET",
    path: "/v1/course-activity",
    schema: z.array(activeCourseSchema),
    ...opt(signal),
  });
}

/** Where the person last stopped reading: among a course's files, or all of theirs. */
export const readingPositionSchema = z.object({
  item_id: z.uuid(),
  title: z.string(),
  page: z.number().int().positive(),
});
export type ReadingPosition = z.output<typeof readingPositionSchema>;

export function fetchReadingPosition(client: ApiClient, courseId: string, signal?: AbortSignal) {
  return client
    .request({
      method: "GET",
      path: `/v1/courses/${encodeURIComponent(courseId)}/reading-position`,
      schema: z.object({ position: readingPositionSchema.nullable() }),
      ...opt(signal),
    })
    .then(({ position }) => position);
}
