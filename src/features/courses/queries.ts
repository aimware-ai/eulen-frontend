import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useApiClient } from "../../lib/api";
import { useMe } from "../preferences/usePreferences";
import { usesCourses } from "../preferences/profile";
import {
  fetchActiveCourses,
  fetchCountries,
  fetchCourse,
  fetchMajors,
  fetchMyCourses,
  fetchReadingPosition,
  fetchUniversities,
  searchCourses,
} from "./api";

/**
 * The catalogue's server state (46-courses.md): every key under `["catalogue"]`. The catalogue changes
 * only when the founders load new data, so its lists are read once per session; the student's own plan
 * is read again when their university or major moves (`MY_COURSES_KEY`, invalidated by a profile save).
 */
export const MY_COURSES_KEY = ["catalogue", "mine"] as const;

/**
 * What the person has done in their courses, apart from the catalogue: the courses they are working in
 * and where they stopped reading. Both move with their work, so they are read again
 * whenever a page shows them.
 */
export const COURSE_WORK_KEY = ["courses"] as const;

/** One course's key, and how long its facts hold: shared with what reads it outside a component. */
export const courseKey = (id: string | null) => ["catalogue", "course", id] as const;
export const COURSE_STALE_MS = 5 * 60_000;

const FOR_THE_SESSION = { staleTime: Infinity, gcTime: Infinity } as const;

/** The countries Eulen is offered in. */
export function useCountries() {
  const client = useApiClient();
  return useQuery({
    queryKey: ["catalogue", "countries"],
    queryFn: ({ signal }) => fetchCountries(client, signal),
    ...FOR_THE_SESSION,
  });
}

/** One country's universities; nothing is read until a country is chosen. */
export function useUniversities(country: string | null) {
  const client = useApiClient();
  return useQuery({
    queryKey: ["catalogue", "universities", country],
    queryFn: ({ signal }) => fetchUniversities(client, country ?? "", signal),
    enabled: country !== null,
    ...FOR_THE_SESSION,
  });
}

/** The majors one university offers; nothing is read until a university is chosen. */
export function useMajors(universityId: string | null) {
  const client = useApiClient();
  return useQuery({
    queryKey: ["catalogue", "majors", universityId],
    queryFn: ({ signal }) => fetchMajors(client, universityId ?? "", signal),
    enabled: universityId !== null,
    ...FOR_THE_SESSION,
  });
}

/**
 * The student's own study plan; `enabled` false reads nothing (the composer's panel is closed). Nor is it
 * read before the profile names a university and a major: there is no plan to read until both are held.
 * A researcher has none, whatever they name.
 */
export function useMyCourses(enabled = true) {
  const client = useApiClient();
  const me = useMe().data;
  const picked = me !== undefined && usesCourses(me) && me.university !== null && me.major !== null;
  return useQuery({
    queryKey: MY_COURSES_KEY,
    queryFn: ({ signal }) => fetchMyCourses(client, signal),
    enabled: enabled && picked,
  });
}

/** How long typing rests before a course search is asked for, as the Library's search waits. */
const SEARCH_DELAY_MS = 300;

/** What was typed, trimmed, once typing has rested: what a course search is asked for. */
export function useSettledQuery(typed: string): string {
  const next = typed.trim();
  const [settled, setSettled] = useState(next);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(next), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [next]);
  return settled;
}

/** Courses matching what was typed, at one university or any; nothing is asked for an empty search. */
export function useCourseSearch(query: string, universityId: string | null = null) {
  const client = useApiClient();
  const words = query.trim();
  return useQuery({
    queryKey: ["catalogue", "search", words, universityId],
    queryFn: ({ signal }) => searchCourses(client, words, universityId, signal),
    enabled: words !== "",
    // The last results stay while the next search runs.
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
}

/** One course; read for no one Courses are not for, whom the backend would answer that none exists. */
export function useCourse(id: string | null) {
  const client = useApiClient();
  const allowed = usesCourses(useMe().data);
  return useQuery({
    queryKey: courseKey(id),
    queryFn: ({ signal }) => fetchCourse(client, id ?? "", signal),
    enabled: id !== null && allowed,
    staleTime: COURSE_STALE_MS,
  });
}

/** The courses the person has worked on, the latest first; read for no one Courses are not for. */
export function useActiveCourses() {
  const client = useApiClient();
  const allowed = usesCourses(useMe().data);
  return useQuery({
    queryKey: ["courses", "active"],
    queryFn: ({ signal }) => fetchActiveCourses(client, signal),
    enabled: allowed,
  });
}

/** Where the person last stopped reading among the course's files, or null. */
export function useReadingPosition(courseId: string) {
  const client = useApiClient();
  return useQuery({
    queryKey: ["courses", "reading", courseId],
    queryFn: ({ signal }) => fetchReadingPosition(client, courseId, signal),
  });
}
