import type { IntlShape } from "react-intl";

/**
 * When a limit lifts (22-plans-brief.md §9, `{time}`; doc 21 D4): the time alone when it is today, the
 * day and the time otherwise. A 5-day window can reset days away, and a time alone would name the wrong
 * day.
 */
export function resetTime(intl: IntlShape, instant: Date, now: Date = new Date()): string {
  const sameDay =
    instant.getFullYear() === now.getFullYear() &&
    instant.getMonth() === now.getMonth() &&
    instant.getDate() === now.getDate();
  return sameDay
    ? intl.formatTime(instant, { hour: "numeric", minute: "2-digit" })
    : intl.formatDate(instant, { dateStyle: "medium", timeStyle: "short" });
}
