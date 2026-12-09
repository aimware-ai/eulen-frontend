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
  fetchSet,
  listSets,
} from "./api";

/**
 * Flashcards and quizzes' server state (28-flashcards-architecture.md §5): every key under `["cards"]`, so
 * a saved session, a new set or a deletion refreshes every count the screens show from the backend.
 */
export const CARDS_KEY = ["cards"] as const;

export const setsKey = (source: { kind: string; id: string } | null) =>
  source === null
    ? (["cards", "sets"] as const)
    : (["cards", "sets", source.kind, source.id] as const);
export const setKey = (id: string) => ["cards", "set", id] as const;
export const cardsKey = (id: string, dueOnly: boolean) =>
  ["cards", "cards", id, dueOnly ? "due" : "all"] as const;
export const attemptsKey = (id: string) => ["cards", "attempts", id] as const;
export const attemptKey = (setId: string, attemptId: string) =>
  ["cards", "attempt", setId, attemptId] as const;
export const DUE_KEY = ["cards", "due"] as const;

export type SetPages = InfiniteData<Page<CardSet[]>>;

/** The student's sets, newest first, a page at a time; with `source`, only those made from it. */
export function useSets(source: { kind: string; id: string } | null = null) {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: setsKey(source),
    queryFn: ({ pageParam, signal }) => listSets(client, pageParam, source, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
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
    // A past attempt never changes (`CardAttempt`: the verdict is stored once).
    staleTime: Infinity,
  });
}

/** Due cards across every set, interleaved by the backend (F9). */
export function useDue() {
  const client = useApiClient();
  return useQuery({
    queryKey: DUE_KEY,
    queryFn: ({ signal }) => fetchDue(client, signal),
    refetchOnWindowFocus: true,
  });
}

/** Reads everything again: a session was saved, a set made or deleted. */
export function refreshCards(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: CARDS_KEY });
}

/** Every set the list holds, in its order. */
export function flatten(data: SetPages | undefined): CardSet[] {
  return data === undefined ? [] : data.pages.flatMap((page) => page.body);
}
