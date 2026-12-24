import type { IntlShape } from "react-intl";

/**
 * When something happens or happened, in the student's words and time zone: "in 10 minutes",
 * "tomorrow", "in 3 days", then a date beyond a week (29-flashcards.md §4). Presentation only: the
 * instant is always the backend's (`next_due_at`, a card's `due_at`), never one this app computed.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The calendar day an instant falls on in `timeZone` (the device's when unknown), as a day count. */
function calendarDay(at: number, timeZone: string | undefined): { day: number; year: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    ...(timeZone === undefined ? {} : { timeZone }),
  }).formatToParts(at);
  const part = (type: string) => Number(parts.find((each) => each.type === type)?.value ?? "0");
  const year = part("year");
  return { day: Date.UTC(year, part("month") - 1, part("day")) / DAY, year };
}

/**
 * Within today, minutes or hours; then calendar days in the student's time zone ("tomorrow" is the next
 * date on their calendar, not 24 hours on); beyond a week, the date.
 */
export function when(
  intl: IntlShape,
  iso: string,
  now: number,
  timeZone: string | undefined,
): string {
  const at = Date.parse(iso);
  const relative = { numeric: "auto" } as const;
  const target = calendarDay(at, timeZone);
  const today = calendarDay(now, timeZone);
  const days = target.day - today.day;
  const delta = at - now;
  const minutes = Math.round(delta / MINUTE);
  if (Math.abs(delta) < MINUTE) return intl.formatRelativeTime(0, "minute", relative);
  if (Math.abs(minutes) < 60) return intl.formatRelativeTime(minutes, "minute", relative);
  // What rounds up to an hour is one, across midnight too.
  if (days === 0 || Math.abs(delta) < HOUR) {
    return intl.formatRelativeTime(Math.round(delta / HOUR), "hour", relative);
  }
  if (Math.abs(days) < 7) return intl.formatRelativeTime(days, "day", relative);
  return intl.formatDate(at, {
    day: "numeric",
    month: "long",
    ...(target.year === today.year ? {} : { year: "numeric" }),
    ...(timeZone === undefined ? {} : { timeZone }),
  });
}

/** A day, for a set's creation and a past session's heading. */
export function day(intl: IntlShape, iso: string, timeZone: string | undefined): string {
  return intl.formatDate(Date.parse(iso), {
    dateStyle: "medium",
    ...(timeZone === undefined ? {} : { timeZone }),
  });
}

/** A moment, for a history row: the date and the time. */
export function moment(intl: IntlShape, iso: string, timeZone: string | undefined): string {
  return intl.formatDate(Date.parse(iso), {
    dateStyle: "medium",
    timeStyle: "short",
    ...(timeZone === undefined ? {} : { timeZone }),
  });
}
