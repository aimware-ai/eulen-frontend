import { z } from "../../lib/api/zod";
import type { ApiClient, Page } from "../../lib/api";
import { examSchema } from "../exams/api";

/**
 * The Dashboard, as `eulen-backend` serves it (`GET /v1/dashboard`: `eulen/retention/router.py`
 * `DashboardResponse`, built by `eulen/retention/dashboard.py`; 33-dashboard.md §4). Every number here
 * is the backend's, measured from what the student actually did; the client draws it and adds nothing.
 *
 * Idle has no dashboard: the backend refuses with `not_entitled` rather than send an empty one, and the
 * page says the plan does not include it. The payload's `usage` is not read here: the allowance is read
 * from `GET /v1/usage`, the query Plan and usage reads and every turn's `budget` event replaces, so the
 * two pages can never show different figures (D5).
 */

const timestamp = z.iso.datetime({ offset: true });
/** A calendar date, `YYYY-MM-DD`: already the student's own day, in their profile's time zone. */
const day = z.iso.date();

/** §17.2's streak: consecutive local days studied (a message answered, cards reviewed, pages read). */
const streakSchema = z.object({
  /** Consecutive days ending today or yesterday; 0 when the run is broken or never started. */
  days: z.number().int().nonnegative(),
  /** The last day studied, or null for an account that has never had one. */
  last_active_day: day.nullable(),
  /** Whether today already counts. */
  active_today: z.boolean(),
});
export type Streak = z.output<typeof streakSchema>;

/** What the student's days add up to, over all of them (eulen-backend §32.142). */
const studyRecordSchema = z.object({
  longest_streak: z.number().int().nonnegative(),
  study_days: z.number().int().nonnegative(),
  /** Each milestone reached, with the day it first was, in the order they were reached. */
  milestones: z.array(z.object({ days: z.number().int().positive(), reached_on: day })),
});
export type StudyRecord = z.output<typeof studyRecordSchema>;

/** One conversation, by its last activity (the rail's order). */
const threadSchema = z.object({
  id: z.uuid(),
  title: z.string().nullable(),
  last_activity_at: timestamp,
});
export type RecentThread = z.output<typeof threadSchema>;

/** The student's study days, for "Days you studied, by week" (BD3). */
const activitySchema = z.object({
  /** The student's own date now. */
  today: day,
  /**
   * The first day the list covers: today minus 62 days, enough for the week in progress and the eight
   * before it. The chart uses the week in progress and the seven before.
   */
  since: day,
  /** The days in `[since, today]` studied, ascending. */
  days: z.array(day),
});
export type Activity = z.output<typeof activitySchema>;

/** The week's recap (§17.3): one paragraph phrased from measured facts, and the facts themselves. */
const factsSchema = z.object({
  week_start: day,
  week_end: day,
  days_studied: z.number().int().nonnegative(),
  turns: z.number().int().nonnegative(),
  /** Absent from a recap made before card reviews were counted (eulen-backend §32.135). */
  cards_reviewed: z.number().int().nonnegative().default(0),
  /** Absent from a recap made before reading was counted (eulen-backend §32.142). */
  pages_read: z.number().int().nonnegative().default(0),
  streak_days: z.number().int().nonnegative(),
  topics: z.array(z.string()).default([]),
  task_results: z.array(z.string()).default([]),
  milestones: z.array(z.number().int().positive()).default([]),
  /**
   * The catalogue courses the week's conversations were filed under, by their catalogue names, in
   * the recap's own language (eulen-backend §17.3, §32.131). Absent from a recap made before courses.
   */
  courses: z.array(z.string()).default([]),
});
export type RecapFacts = z.output<typeof factsSchema>;

const recapSchema = z.object({
  id: z.uuid(),
  week_start: day,
  summary: z.string(),
  /**
   * The facts as stored. A recap whose facts this app cannot read still shows its summary; only the
   * facts are left out (`facts` is null then), never guessed.
   */
  facts: factsSchema.nullable().catch(null),
  /** The language the summary was written in (BD5), or null for a recap stored before it was kept. */
  language: z.enum(["en", "ar"]).nullable().catch(null).default(null),
});
export type Recap = z.output<typeof recapSchema>;

/**
 * A catalogue course as a Dashboard row names it (eulen-backend `CourseRefResponse`, §32.131): both
 * names always set, a course published in one language named in it for both readers. Its page has
 * the rest (`/courses/$courseId`).
 */
const courseSchema = z.object({
  id: z.uuid(),
  code: z.string().nullable(),
  name_en: z.string(),
  name_ar: z.string(),
});
export type CourseRef = z.output<typeof courseSchema>;

/** A deadline-driven task with its deadline still ahead (Max). */
const deadlineSchema = z.object({
  task_id: z.uuid(),
  instruction: z.string(),
  due_at: timestamp,
  /** The course the task prepares for, where it is filed under one; else null. */
  course: courseSchema.nullable().default(null),
});

/** The cards due now in one course's sets: its own review queue's `total_due` (§32.131). */
const courseDueSchema = z.object({
  course: courseSchema,
  due: z.number().int().positive(),
});
export type CourseDue = z.output<typeof courseDueSchema>;

export type Deadline = z.output<typeof deadlineSchema>;

/**
 * A task's run that delivered something in the last 30 days (Max): `monitoring_results`, which despite
 * its name holds any task whose run surfaced a result (a changed page, preparation material, a research
 * report; `agent.queries.monitored_results`), so the page calls them what the student's tasks found.
 * Whatever became of the task, they stay: a task the student ended is not filtered out (D20).
 */
const findingSchema = z.object({
  task_id: z.uuid(),
  instruction: z.string(),
  finished_at: timestamp,
  /** Where the result was written, when the student may open it now (BD4); else both null. */
  thread_id: z.uuid().nullable().default(null),
  message_id: z.uuid().nullable().default(null),
});
export type Finding = z.output<typeof findingSchema>;

export const dashboardSchema = z.object({
  /** `basic` (Plus, Pro) or `full` (Max). Read as a string: the backend may add a rung. */
  access: z.string(),
  generated_at: timestamp,
  streak: streakSchema,
  /** Absent from a backend that has not published it: nothing is said of it then. */
  study_record: studyRecordSchema.nullable().default(null),
  recent_threads: z.array(threadSchema),
  activity: activitySchema,
  /** Cards due now across every set (BD2): the number Flashcards' review starts from. */
  cards_due: z.number().int().nonnegative(),
  /**
   * The courses whose sets have cards due now, the most due first. They sum to at most `cards_due`: a
   * set filed under no course is in the total and in no course.
   */
  courses_due: z.array(courseDueSchema).default([]),
  latest_recap: recapSchema.nullable(),
  /** The exam dates the student saved that are still ahead, soonest first (every plan here). */
  upcoming_exams: z.array(examSchema).default([]),
  upcoming_deadlines: z.array(deadlineSchema),
  monitoring_results: z.array(findingSchema),
});
export type Dashboard = z.output<typeof dashboardSchema>;

/** How many recaps "Earlier weeks" reads at a time: about two months. */
export const RECAPS_PAGE = 8;

/** One page of every recap the student has, latest week first (`GET /v1/recaps`). */
export function listRecaps(
  client: ApiClient,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<Page<Recap[]>> {
  const params = new URLSearchParams({ limit: String(RECAPS_PAGE) });
  if (cursor !== null) params.set("cursor", cursor);
  return client.requestPage({
    method: "GET",
    path: `/v1/recaps?${params.toString()}`,
    schema: z.array(recapSchema),
    ...(signal === undefined ? {} : { signal }),
  });
}

export function fetchDashboard(client: ApiClient, signal?: AbortSignal): Promise<Dashboard> {
  return client.request({
    method: "GET",
    path: "/v1/dashboard",
    schema: dashboardSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}
