import type { IntlShape } from "react-intl";

/**
 * When something happens or happened, in the student's words and time zone: "in 10 minutes",
 * "tomorrow", "in 3 days", then a date beyond a week (29-flashcards.md §4). Presentation only: the
 * instant is always the backend's (`next_due_at`, a card's `due_at`), never one this app computed.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function when(
  intl: IntlShape,
  iso: string,
  now: number,
  timeZone: string | undefined,
): string {
  const at = Date.parse(iso);
  const delta = at - now;
  const ahead = Math.abs(delta);
  const sign = delta < 0 ? -1 : 1;
  const relative = { numeric: "auto" } as const;
  if (ahead < MINUTE) return intl.formatRelativeTime(0, "minute", relative);
  if (ahead < HOUR)
    return intl.formatRelativeTime(sign * Math.round(ahead / MINUTE), "minute", relative);
  if (ahead < DAY)
    return intl.formatRelativeTime(sign * Math.round(ahead / HOUR), "hour", relative);
  if (ahead < 7 * DAY)
    return intl.formatRelativeTime(sign * Math.round(ahead / DAY), "day", relative);
  return intl.formatDate(at, {
    day: "numeric",
    month: "long",
    ...(new Date(at).getUTCFullYear() === new Date(now).getUTCFullYear()
      ? {}
      : { year: "numeric" }),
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
