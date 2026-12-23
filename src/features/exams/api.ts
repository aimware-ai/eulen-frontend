import type { ApiClient } from "../../lib/api";
import { z } from "../../lib/api/zod";

/**
 * The person's own exam dates, as `eulen-backend` serves them (`eulen/accounts/exams_router.py`;
 * 46-courses.md §4.5). On every plan. A date is what the person typed, never the university's.
 */
export const examSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  course: z
    .object({
      id: z.uuid(),
      code: z.string().nullable(),
      name_en: z.string(),
      name_ar: z.string(),
    })
    .nullable(),
  on_date: z.iso.date(),
  /** The wall-clock time it starts ("09:00:00"), or null where none was given. */
  at_time: z.string().nullable(),
  timezone: z.string(),
  /** What it covers, in the person's own words, or null where they did not say. */
  covers: z.string().nullable().default(null),
  /** Calendar days from today to the exam where it is held: 0 on its day, negative after. */
  days_left: z.number().int(),
});
export type Exam = z.output<typeof examSchema>;

/** The whole of an exam, as it is saved. */
export interface ExamDraft {
  title: string;
  course_id: string | null;
  on_date: string;
  /** "09:00", or null. */
  at_time: string | null;
  timezone: string;
  covers: string | null;
}

/** The longest title the backend takes (`MAX_TITLE`). */
export const MAX_EXAM_TITLE = 120;
/** The longest account of what an exam covers the backend takes (`MAX_COVERS`). */
export const MAX_EXAM_COVERS = 300;
/** How far ahead an exam may be, in days (`MAX_AHEAD`). */
export const MAX_DAYS_AHEAD = 1_098;

/** Every exam saved, soonest first and past ones included; with a course, that course's. */
export function fetchExams(
  client: ApiClient,
  course: string | null,
  signal?: AbortSignal,
): Promise<Exam[]> {
  const query = course === null ? "" : `?course_id=${encodeURIComponent(course)}`;
  return client.request({
    method: "GET",
    path: `/v1/exams${query}`,
    schema: z.array(examSchema),
    ...(signal === undefined ? {} : { signal }),
  });
}

/** Saves a new exam, or over the one `id` names. */
export function saveExam(client: ApiClient, id: string | null, draft: ExamDraft): Promise<Exam> {
  return id === null
    ? client.request({
        method: "POST",
        path: "/v1/exams",
        body: draft,
        schema: examSchema,
        // The same exam sent again is the one already saved, so a retry is safe.
        idempotencyKey: crypto.randomUUID(),
      })
    : client.request({
        method: "PUT",
        path: `/v1/exams/${encodeURIComponent(id)}`,
        body: draft,
        schema: examSchema,
      });
}

export function deleteExam(client: ApiClient, id: string): Promise<undefined> {
  return client.request({
    method: "DELETE",
    path: `/v1/exams/${encodeURIComponent(id)}`,
    schema: z.undefined(),
  });
}

/** One exam, or every one still ahead, as a calendar file (`.ics`). */
export function fetchCalendar(client: ApiClient, id: string | null): Promise<Blob> {
  return client.requestBytes({
    path: `/v1/exams/calendar.ics${id === null ? "" : `?exam_id=${encodeURIComponent(id)}`}`,
    accept: "text/calendar",
  });
}
