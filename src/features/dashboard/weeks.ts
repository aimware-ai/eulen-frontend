import { dayFromIso, type Weekday, weekStartOf } from "../../components/date-picker/calendar-date";
import type { Activity } from "./api";

/**
 * The student's study days as whole weeks (33-dashboard.md §6.4): how many days of each of the last
 * `WEEKS` weeks were studied, oldest first, the last being the week in progress. Weeks run Monday to
 * Sunday in every language, as the recap's do (D22), so the chart and "Your week" give one week one
 * number. Days, not messages: a habit is how often, not how much (D7).
 */

/** The first day of the backend's week (`eulen/retention/recap.py`): Monday. */
const FIRST_DAY: Weekday = 1;

/** Eight weeks: enough to see a pattern, few enough to read at a glance on a phone. */
export const WEEKS = 8;

export interface StudyWeek {
  /** The week's first day, a day number (`calendar-date.ts`). */
  start: number;
  /** Days studied in it, 0 to 7; in the week in progress, so far. */
  days: number;
  /** Whether this is the week `today` is in. */
  current: boolean;
}

/**
 * The last `WEEKS` weeks ending with today's, or null when the backend's dates cannot be read or its
 * list does not reach back to the first of them (it covers 63 days, nine weeks from any weekday, so a
 * shorter list means a backend this app does not know: nothing is drawn rather than a week undercounted).
 */
export function studyWeeks(activity: Activity): StudyWeek[] | null {
  const today = dayFromIso(activity.today);
  const since = dayFromIso(activity.since);
  if (today === null || since === null) return null;
  const thisWeek = weekStartOf(today, FIRST_DAY);
  const first = thisWeek - (WEEKS - 1) * 7;
  if (since > first) return null;
  const studied = new Set<number>();
  for (const iso of activity.days) {
    const dayNumber = dayFromIso(iso);
    if (dayNumber !== null && dayNumber >= first && dayNumber <= today) studied.add(dayNumber);
  }
  return Array.from({ length: WEEKS }, (_unused, index) => {
    const start = first + index * 7;
    let days = 0;
    for (let offset = 0; offset < 7; offset += 1) if (studied.has(start + offset)) days += 1;
    return { start, days, current: start === thisWeek };
  });
}
