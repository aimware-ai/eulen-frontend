import {
  type InfiniteData,
  type QueryClient,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import { type Page, useApiClient } from "../../lib/api";
import {
  type CardSet,
  fetchAttempt,
  fetchAttempts,
  fetchCards,
  fetchDue,
  fetchExamCards,
  fetchMissed,
  fetchStudySession,
  fetchSet,
  listSets,
  type SetFilter,
  type StudySession,
} from "./api";

/**
 * Flashcards and quizzes' server state (28-flashcards-architecture.md §5): every key under `["cards"]`, so
 * a saved session, a new set or a deletion refreshes every count the screens show from the backend.
 */
export const CARDS_KEY = ["cards"] as const;

export const setsKey = (filter: SetFilter) =>
  filter === null
    ? (["cards", "sets"] as const)
    : "source" in filter
      ? (["cards", "sets", filter.source.kind, filter.source.id] as const)
      : "course" in filter
        ? (["cards", "sets", "course", filter.course] as const)
        : (["cards", "sets", "query", filter.query] as const);
export const setKey = (id: string) => ["cards", "set", id] as const;
export const cardsKey = (id: string, dueOnly: boolean) =>
  ["cards", "cards", id, dueOnly ? "due" : "all"] as const;
export const attemptsKey = (id: string) => ["cards", "attempts", id] as const;
export const attemptKey = (setId: string, attemptId: string) =>
  ["cards", "attempt", setId, attemptId] as const;
const DUE_KEY = ["cards", "due"] as const;
export const dueKey = (course: string | null) =>
  course === null ? DUE_KEY : (["cards", "due", course] as const);

export type SetPages = InfiniteData<Page<CardSet[]>>;

/**
 * The student's sets, newest first, a page at a time; with a filter, only those made from one source or
 * filed under one course.
 */
export function useSets(filter: SetFilter = null, enabled = true) {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: setsKey(filter),
    queryFn: ({ pageParam, signal }) => listSets(client, pageParam, filter, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    enabled,
    // "Due" moves with the clock: read again when the student comes back to the tab.
    refetchOnWindowFocus: true,
  });
}

export function useSet(id: string) {
  const client = useApiClient();
  return useQuery({
    queryKey: setKey(id),
    queryFn: ({ signal }) => fetchSet(client, id, signal),
    refetchOnWindowFocus: true,
  });
}

export function useCards(id: string, dueOnly = false) {
  const client = useApiClient();
  return useQuery({
    queryKey: cardsKey(id, dueOnly),
    queryFn: ({ signal }) => fetchCards(client, id, dueOnly, signal),
  });
}

export function useAttempts(id: string) {
  const client = useApiClient();
  return useQuery({
    queryKey: attemptsKey(id),
    queryFn: ({ signal }) => fetchAttempts(client, id, signal),
  });
}

export function useAttempt(setId: string, attemptId: string) {
  const client = useApiClient();
  return useQuery({
    queryKey: attemptKey(setId, attemptId),
    queryFn: ({ signal }) => fetchAttempt(client, setId, attemptId, signal),
    // Its verdicts are stored once; only removing a card changes it, and that reads everything again.
    staleTime: Infinity,
  });
}

/** Due cards across every set, or across one course's sets, interleaved by the backend (F9). */
export function useDue(course: string | null = null, enabled = true) {
  const client = useApiClient();
  return useQuery({
    queryKey: dueKey(course),
    queryFn: ({ signal }) => fetchDue(client, course, signal),
    enabled,
    refetchOnWindowFocus: true,
  });
}

/** The cards of an exam's course to go through before it, on every plan (46-courses.md §4.5). */
export function useExamCards(exam: string | null) {
  const client = useApiClient();
  return useQuery({
    queryKey: ["cards", "exam", exam],
    queryFn: ({ signal }) => fetchExamCards(client, exam ?? "", signal),
    enabled: exam !== null,
    refetchOnWindowFocus: true,
  });
}

/** The cards the student last got wrong, across every set or one course's sets. */
export function useMissed(course: string | null = null, enabled = true) {
  const client = useApiClient();
  return useQuery({
    queryKey: ["cards", "missed", course],
    queryFn: ({ signal }) => fetchMissed(client, course, signal),
    enabled,
  });
}

/** What to study in the next few minutes, across every set (46-courses.md §6). */
export function useStudySession(enabled = true) {
  const client = useApiClient();
  return useQuery({
    queryKey: ["cards", "session"],
    queryFn: ({ signal }) => fetchStudySession(client, signal),
    enabled,
    refetchOnWindowFocus: true,
  });
}

/**
 * Whether a session brings together more than one thing to do. With only one, that thing's own way in
 * says it already, and a second would be the same cards twice.
 */
export function isMixed(session: StudySession): boolean {
  const parts = [session.for_exams, session.due, session.missed, session.reading === null ? 0 : 1];
  return session.cards.length > 0 && parts.filter((count) => count > 0).length > 1;
}

/**
 * The cards never studied, across every set or one course's, and a set to start them in: the newest that
 * holds any. Null when there are none, or none in the sets read so far.
 */
export function useNewCards(course: string | null = null): { count: number; set: CardSet } | null {
  const count = useDue(course).data?.total_new ?? 0;
  const sets = useSets(course === null ? null : { course });
  const set = flatten(sets.data).find((each) => each.new_count > 0);
  return count === 0 || set === undefined ? null : { count, set };
}

/**
 * Reads everything again: a session was saved, a set or a card made, changed or deleted. What no screen
 * shows is dropped rather than marked old: a session keeps the deck it starts with, so one started from
 * an old copy would hold a card that is gone, and could never be saved.
 */
export function refreshCards(queryClient: QueryClient): Promise<void> {
  queryClient.removeQueries({ queryKey: CARDS_KEY, type: "inactive" });
  return queryClient.invalidateQueries({ queryKey: CARDS_KEY });
}

/** Every set the list holds, in its order. */
export function flatten(data: SetPages | undefined): CardSet[] {
  return data === undefined ? [] : data.pages.flatMap((page) => page.body);
}
