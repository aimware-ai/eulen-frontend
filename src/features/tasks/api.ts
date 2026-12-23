import { z } from "../../lib/api/zod";
import type { ApiClient, Page } from "../../lib/api";
import type { TaskKind } from "./kinds";

/**
 * Agent tasks, as `eulen-backend` serves them (`eulen/agent/router.py`, `schemas.py`, `tasks.py`;
 * 30-council-and-tasks.md §4, §6): standing instructions on a schedule the backend proves and runs, each
 * run recorded with an honest outcome. The backend is the only judge of a schedule: the app builds the
 * rule and words what the backend refuses (`details.code`).
 */

const timestamp = z.iso.datetime({ offset: true });
/** A decimal the backend sends as a string or a number; kept as written, never recalculated. */
const decimal = z.union([z.string(), z.number()]).transform((value) => String(value));

export { isTaskKind, TASK_KINDS, type TaskKind } from "./kinds";

/** `TaskStatus`. Read as a string: the backend may add one. `cancelled` is a task the student ended. */
export type TaskStatus = "active" | "paused" | "completed" | "cancelled";

/** `PreparationLead`: how far ahead of a one-time deadline the preparation starts. */
export const LEADS = ["at_deadline", "one_hour", "one_day", "three_days", "one_week"] as const;
export type PreparationLead = (typeof LEADS)[number];

/** Each lead in minutes, as the backend stores it (`PREPARATION_LEAD_MINUTES`). */
export const LEAD_MINUTES: Readonly<Record<PreparationLead, number>> = {
  at_deadline: 0,
  one_hour: 60,
  one_day: 24 * 60,
  three_days: 3 * 24 * 60,
  one_week: 7 * 24 * 60,
};

/** The lead a stored minute count is, or `null` for a figure none of the presets names. */
export function leadOf(minutes: number): PreparationLead | null {
  return LEADS.find((lead) => LEAD_MINUTES[lead] === minutes) ?? null;
}

/** `TaskResponse`. */
export const taskSchema = z.object({
  id: z.uuid(),
  kind: z.string(),
  instruction: z.string(),
  status: z.string(),
  schedule_kind: z.string(),
  timezone: z.string(),
  rrule: z.string().nullable(),
  next_run_at: timestamp,
  /** Every run still ahead, soonest first: a preparation runs several times before its deadline. */
  upcoming_runs: z.array(timestamp).default([]),
  deadline_at: timestamp.nullable(),
  prepare_before_minutes: z.number().int().nonnegative(),
  skills: z.array(z.string()).default([]),
  consecutive_failures: z.number().int().nonnegative(),
  check_credits: decimal.nullable().default(null),
  thread_id: z.uuid().nullable().default(null),
  /** The catalogue course a preparation task prepares for (46-courses.md), or null. */
  course_id: z.uuid().nullable().default(null),
  monitoring_target_url: z.string().nullable().default(null),
  created_at: timestamp.nullable().default(null),
  last_run_at: timestamp.nullable().default(null),
});
export type Task = z.output<typeof taskSchema>;

/** `TaskRunResponse`. */
export const runSchema = z.object({
  id: z.uuid(),
  scheduled_instant: timestamp,
  started_at: timestamp.nullable(),
  finished_at: timestamp.nullable(),
  /** `running`, `succeeded`, `failed`, `skipped`. */
  status: z.string(),
  surfaced: z.boolean(),
  credits_settled: decimal.nullable(),
  result_message_id: z.uuid().nullable().default(null),
  research_run_id: z.uuid().nullable().default(null),
  result_excerpt: z.string().nullable().default(null),
  failure_code: z.string().nullable().default(null),
  /**
   * The backend's own account of a failure, in English: never shown. Read only for whether there was
   * one, for runs recorded before `failure_code` existed (migration 0076 gives those no code).
   */
  failure_reason: z.string().nullable().default(null),
});
export type TaskRun = z.output<typeof runSchema>;

/** `GET /v1/capabilities/tasks`: the limit, how many stand now, and a check's most cost. */
export const taskCapabilitiesSchema = z.object({
  max_standing: z.number().int().positive(),
  standing: z.number().int().nonnegative(),
  monitoring_check_credits: decimal,
});
export type TaskCapabilities = z.output<typeof taskCapabilitiesSchema>;

const tasksSchema = z.array(taskSchema);
const runsSchema = z.array(runSchema);

/** Whether a task can still run: active or paused. */
export function isStanding(status: string): boolean {
  return status === "active" || status === "paused";
}

/**
 * Whether the student ended it. An ended task is gone from every view of theirs (§6.2): the backend keeps
 * its record, so no list asks for it, and its address says it is not there.
 */
export function isEnded(status: string): boolean {
  return status === "cancelled";
}

/** The statuses each part of the list shows (§6.2): a task the student ended is in neither. */
export const STANDING: readonly TaskStatus[] = ["active", "paused"];
export const FINISHED: readonly TaskStatus[] = ["completed"];

export const PAGE_SIZE = 50;

export function listTasks(
  client: ApiClient,
  statuses: readonly TaskStatus[],
  cursor: string | null,
  signal?: AbortSignal,
  course: string | null = null,
): Promise<Page<Task[]>> {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
  for (const status of statuses) params.append("status", status);
  if (cursor !== null) params.set("cursor", cursor);
  if (course !== null) params.set("course_id", course);
  return client.requestPage({
    method: "GET",
    path: `/v1/tasks?${params.toString()}`,
    schema: tasksSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

export function fetchTask(client: ApiClient, taskId: string, signal?: AbortSignal): Promise<Task> {
  return client.request({
    method: "GET",
    path: `/v1/tasks/${encodeURIComponent(taskId)}`,
    schema: taskSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

export function listRuns(
  client: ApiClient,
  taskId: string,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<Page<TaskRun[]>> {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
  if (cursor !== null) params.set("cursor", cursor);
  return client.requestPage({
    method: "GET",
    path: `/v1/tasks/${encodeURIComponent(taskId)}/runs?${params.toString()}`,
    schema: runsSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

export function fetchTaskCapabilities(
  client: ApiClient,
  signal?: AbortSignal,
): Promise<TaskCapabilities> {
  return client.request({
    method: "GET",
    path: "/v1/capabilities/tasks",
    schema: taskCapabilitiesSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

/** What a task does and when: the body of a create (with its kind and conversation) and of a change. */
export interface TaskDefinition {
  instruction: string;
  schedule_kind: "recurring" | "deadline";
  timezone: string;
  rrule: string | null;
  deadline_at: string | null;
  prepare_before: PreparationLead;
  monitoring_target_url: string | null;
  skills: readonly string[];
}

export interface NewTask extends TaskDefinition {
  kind: TaskKind;
  /** The conversation its results go to; without one, the backend opens one for the task (B4). */
  thread_id: string | null;
  /** Runs once, now (B5): a one-time research or preparation task. */
  run_now: boolean;
  /** The course a preparation task prepares for; the backend takes it for no other kind. */
  course_id: string | null;
}

/** Sets up a task. The key makes a repeat of this request the same task, so it may be retried. */
export function createTask(
  client: ApiClient,
  task: NewTask,
  idempotencyKey: string,
): Promise<Task> {
  const { thread_id: threadId, course_id: courseId, ...rest } = task;
  return client.request({
    method: "POST",
    path: "/v1/tasks",
    body: {
      ...rest,
      ...(threadId === null ? {} : { thread_id: threadId }),
      ...(courseId === null ? {} : { course_id: courseId }),
    },
    schema: taskSchema,
    idempotencyKey,
  });
}

/** Changes what a standing task does and when (B6). The kind and the conversation stay. */
export function updateTask(
  client: ApiClient,
  taskId: string,
  definition: TaskDefinition,
): Promise<Task> {
  return client.request({
    method: "PUT",
    path: `/v1/tasks/${encodeURIComponent(taskId)}`,
    body: definition,
    schema: taskSchema,
  });
}

export type TaskAction = "pause" | "resume" | "cancel";

/** Pauses, resumes or ends a task. Ending is for good: the backend has no way back. */
export function actOnTask(client: ApiClient, taskId: string, action: TaskAction): Promise<Task> {
  return client.request({
    method: "PATCH",
    path: `/v1/tasks/${encodeURIComponent(taskId)}?action=${action}`,
    schema: taskSchema,
  });
}
