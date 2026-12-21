import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";
import type { Locale } from "../../lib/i18n/locales";

/**
 * The academic catalogue, as `eulen-backend` serves it (`eulen/accounts/catalogue_router.py`; 46-courses.md):
 * the universities a student picks from, the majors each offers, and the courses of each. Every entry
 * comes from the founders' curated data; the client shows it and invents none.
 */

const universitySchema = z.object({ id: z.uuid(), name_en: z.string(), name_ar: z.string() });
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
  university: universitySchema,
  /** Taken out of the catalogue: still opens, with what was filed under it, and is offered nowhere. */
  withdrawn: z.boolean().default(false),
});
export type Course = z.output<typeof courseSchema>;

const plannedSchema = z.object({
  course: courseSchema,
  year: z.number().int().nullable().default(null),
  semester: z.number().int().nullable().default(null),
});
export type PlannedCourse = z.output<typeof plannedSchema>;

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

/** A course as one line: its name, then its code where it has one. */
export function courseLabel(locale: Locale, course: Course): string {
  const name = nameIn(locale, course);
  return course.code === null ? name : `${name} · ${course.code}`;
}

/** The backend's bound on one search (`catalogue.MAX_SEARCH_RESULTS`). */
export const SEARCH_LIMIT = 50;

const opt = (signal: AbortSignal | undefined) => (signal === undefined ? {} : { signal });

export function fetchUniversities(client: ApiClient, signal?: AbortSignal) {
  return client.request({
    method: "GET",
    path: "/v1/catalogue/universities",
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

/** Courses whose names or code hold every word of `query`, in either language, from any university. */
export function searchCourses(client: ApiClient, query: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ q: query, limit: String(SEARCH_LIMIT) });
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
    schema: courseSchema,
    ...opt(signal),
  });
}
