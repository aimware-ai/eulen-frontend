/**
 * The Dashboard's server state, one key. Its own module so the notifications' stream can read it again
 * when something arrives without drawing the Dashboard's code into its chunk.
 */
export const DASHBOARD_KEY = ["dashboard"] as const;

/** The courses the student has worked on (`GET /v1/course-activity`), shown on the Dashboard. */
export const COURSE_ACTIVITY_KEY = ["dashboard", "course-activity"] as const;
