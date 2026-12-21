import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useApiClient } from "../../lib/api";
import { useMe } from "../preferences/usePreferences";
import { fetchCourse, fetchMajors, fetchMyCourses, fetchUniversities, searchCourses } from "./api";

/**
 * The catalogue's server state (46-courses.md): every key under `["catalogue"]`. The catalogue changes
 * only when the founders load new data, so its lists are read once per session; the student's own plan
 * is read again when their university or major moves (`MY_COURSES_KEY`, invalidated by a profile save).
 */
export const MY_COURSES_KEY = ["catalogue", "mine"] as const;

const FOR_THE_SESSION = { staleTime: Infinity, gcTime: Infinity } as const;

export function useUniversities(enabled = true) {
  const client = useApiClient();
  return useQuery({
    queryKey: ["catalogue", "universities"],
    queryFn: ({ signal }) => fetchUniversities(client, signal),
    enabled,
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
 */
export function useMyCourses(enabled = true) {
  const client = useApiClient();
  const me = useMe().data;
  const picked = me !== undefined && me.university !== null && me.major !== null;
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

/** Courses matching what was typed; nothing is asked for an empty search. */
export function useCourseSearch(query: string) {
  const client = useApiClient();
  const words = query.trim();
  return useQuery({
    queryKey: ["catalogue", "search", words],
    queryFn: ({ signal }) => searchCourses(client, words, signal),
    enabled: words !== "",
    // The last results stay while the next search runs.
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
}

export function useCourse(id: string | null) {
  const client = useApiClient();
  return useQuery({
    queryKey: ["catalogue", "course", id],
    queryFn: ({ signal }) => fetchCourse(client, id ?? "", signal),
    enabled: id !== null,
    staleTime: 5 * 60_000,
  });
}
