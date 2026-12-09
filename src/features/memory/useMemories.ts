import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useApiClient } from "../../lib/api";
import {
  createMemory,
  deleteMemory,
  fetchMemories,
  type Memory,
  type MemoryChange,
  type MemoryPage,
  type NewMemory,
  updateMemory,
} from "./api";

/** The cache key of what Eulen remembers: one read for the whole panel. */
export const MEMORIES_KEY = ["memories"] as const;

/** What Eulen remembers about the student, and how much it may hold. */
export function useMemories(): UseQueryResult<MemoryPage> {
  const client = useApiClient();
  return useQuery({
    queryKey: MEMORIES_KEY,
    queryFn: ({ signal }) => fetchMemories(client, signal),
  });
}

/**
 * Puts a write's answer in the cache. A read sent before the write could answer after it with the facts
 * as they were, so it is cancelled first and the next read starts after the write.
 */
async function settle(
  queryClient: QueryClient,
  change: (memories: readonly Memory[]) => Memory[],
): Promise<void> {
  await queryClient.cancelQueries({ queryKey: MEMORIES_KEY });
  queryClient.setQueryData<MemoryPage>(MEMORIES_KEY, (page) =>
    page === undefined ? page : { ...page, memories: change(page.memories) },
  );
}

/** Adds a fact the student wrote; it leads the list, as the most recently changed. */
export function useAddMemory() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["memories", "add"],
    networkMode: "always",
    mutationFn: (memory: NewMemory) => createMemory(client, memory),
    onSuccess: (memory) =>
      settle(queryClient, (all) => [memory, ...all.filter((each) => each.id !== memory.id)]),
  });
}

/**
 * Corrects a fact, re-ties it, or changes whether every answer uses it. It keeps its place in the list
 * until the list is read again (then it leads, as the most recently changed), so nothing moves under
 * the student while they work through it.
 */
export function useEditMemory() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["memories", "edit"],
    networkMode: "always",
    mutationFn: ({ id, change }: { id: string; change: MemoryChange }) =>
      updateMemory(client, id, change, crypto.randomUUID()),
    onSuccess: (memory) =>
      settle(queryClient, (all) => all.map((each) => (each.id === memory.id ? memory : each))),
    // A fact another tab forgot, or that Eulen changed meanwhile: the list is read again.
    onError: () => queryClient.invalidateQueries({ queryKey: MEMORIES_KEY }),
  });
}

/** Forgets a fact for good. */
export function useForgetMemory() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["memories", "forget"],
    networkMode: "always",
    mutationFn: (id: string) => deleteMemory(client, id),
    onSuccess: (_nothing, id) => settle(queryClient, (all) => all.filter((each) => each.id !== id)),
  });
}
