import {
  type InfiniteData,
  type QueryClient,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import { type Page, useApiClient } from "../../lib/api";
import {
  fetchTask,
  fetchTaskCapabilities,
  FINISHED,
  listRuns,
  listTasks,
  STANDING,
  type Task,
  type TaskRun,
  type TaskStatus,
} from "./api";

/** The tasks' server state: every key under `["tasks"]`. */
export const TASKS_KEY = ["tasks"] as const;
const LISTS_KEY = ["tasks", "list"] as const;
const listKey = (statuses: readonly TaskStatus[]) => [...LISTS_KEY, ...statuses] as const;
export const taskKey = (taskId: string) => ["tasks", "task", taskId] as const;
const runsKey = (taskId: string) => ["tasks", "runs", taskId] as const;
const CAPABILITIES_KEY = ["tasks", "capabilities"] as const;

export type TaskPages = InfiniteData<Page<Task[]>>;
export type RunPages = InfiniteData<Page<TaskRun[]>>;

function useTaskList(statuses: readonly TaskStatus[], enabled: boolean) {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: listKey(statuses),
    queryFn: ({ pageParam, signal }) => listTasks(client, statuses, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    enabled,
  });
}

/**
 * The preparation set up for one course (46-courses.md §4.3), newest first: a course page's list. Under
 * the tasks' own keys, so a task saved or ended anywhere refreshes it.
 */
export function useCourseTasks(courseId: string, enabled: boolean) {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: [...LISTS_KEY, "course", courseId],
    queryFn: ({ pageParam, signal }) =>
      listTasks(client, [...STANDING, ...FINISHED], pageParam, signal, courseId),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    enabled,
  });
}

/** Active and paused tasks, newest first. */
export function useStandingTasks(enabled = true) {
  return useTaskList(STANDING, enabled);
}

/** Finished tasks, newest first. A task the student ended is not among them. */
export function useFinishedTasks(enabled = true) {
  return useTaskList(FINISHED, enabled);
}

/** One task, read again when the tab returns: a run may have changed its next one. */
export function useTask(taskId: string) {
  const client = useApiClient();
  return useQuery({
    queryKey: taskKey(taskId),
    queryFn: ({ signal }) => fetchTask(client, taskId, signal),
    refetchOnWindowFocus: true,
  });
}

/** A task's runs, newest first, a page at a time. */
export function useRuns(taskId: string) {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: runsKey(taskId),
    queryFn: ({ pageParam, signal }) => listRuns(client, taskId, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    refetchOnWindowFocus: true,
  });
}

/** The limit, how many stand now, and a check's most cost (B7). */
export function useTaskCapabilities(enabled = true) {
  const client = useApiClient();
  return useQuery({
    queryKey: CAPABILITIES_KEY,
    queryFn: ({ signal }) => fetchTaskCapabilities(client, signal),
    enabled,
  });
}

/** Every row a paged query holds, in its order. */
export function flattenPages<T>(data: InfiniteData<Page<T[]>> | undefined): T[] {
  return data === undefined ? [] : data.pages.flatMap((page) => page.body);
}

/** A task changed: its page, its runs, the lists and the count read it again; the task is kept as known. */
export function refreshTask(queryClient: QueryClient, task: Task): Promise<void> {
  queryClient.setQueryData(taskKey(task.id), task);
  return queryClient.invalidateQueries({ queryKey: TASKS_KEY });
}

/**
 * What the student is about to arrive at, drawn from the cache before it is read again, without a task
 * that has just been ended: every cached list loses it (one that does not hold it is left as it is, with
 * whatever failure it carries), and the count beside them, which still counts it, is forgotten rather than
 * shown stale or reckoned here, so that no figure is drawn until the backend gives the new one.
 */
export function dropFromLists(queryClient: QueryClient, taskId: string): void {
  queryClient.setQueriesData<TaskPages>({ queryKey: LISTS_KEY }, (data) => {
    const held = data?.pages.some((page) => page.body.some((task) => task.id === taskId));
    if (data === undefined || held !== true) return undefined;
    return {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        body: page.body.filter((task) => task.id !== taskId),
      })),
    };
  });
  queryClient.removeQueries({ queryKey: CAPABILITIES_KEY });
}

/**
 * A task was ended: it is gone from the student's tasks, so nothing of it is kept or read again (a way
 * back to its address reads it afresh and finds it gone), and the lists and the count read afresh.
 */
export function forgetTask(queryClient: QueryClient, taskId: string): Promise<void> {
  queryClient.removeQueries({ queryKey: taskKey(taskId) });
  queryClient.removeQueries({ queryKey: runsKey(taskId) });
  return queryClient.invalidateQueries({ queryKey: TASKS_KEY });
}
