/**
 * The thread list's groups (components/ThreadList.md, 20-chat.md §5.2): when a thread was last active,
 * in the student's own time zone and calendar. Read from `last_activity_at` only; nothing is inferred.
 */

export type ThreadGroupKey = "today" | "yesterday" | "week" | "month" | `older:${string}`;

export interface ThreadGroup {
  key: ThreadGroupKey;
  /** For `older:*`: the first day of that month, to name it. */
  month?: Date;
}

const DAY_MS = 86_400_000;

/** The calendar day a moment falls on in `timeZone`, as a count of days since 1970-01-01. */
function dayNumber(moment: Date, timeZone: string | undefined): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(moment);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return Math.round(Date.UTC(value("year"), value("month") - 1, value("day")) / DAY_MS);
}

function monthOf(moment: Date, timeZone: string | undefined): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
  }).formatToParts(moment);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: value("year"), month: value("month") };
}

/**
 * Today, Yesterday, the previous 7 days, the previous 30 days, then by month. A moment in the future
 * (a clock ahead of the server's) counts as today.
 */
export function groupOf(moment: Date, now: Date, timeZone?: string): ThreadGroup {
  const days = dayNumber(now, timeZone) - dayNumber(moment, timeZone);
  if (days <= 0) return { key: "today" };
  if (days === 1) return { key: "yesterday" };
  if (days <= 7) return { key: "week" };
  if (days <= 30) return { key: "month" };
  const { year, month } = monthOf(moment, timeZone);
  return {
    key: `older:${year}-${String(month).padStart(2, "0")}`,
    // Noon UTC on the 1st names the right month in every time zone.
    month: new Date(Date.UTC(year, month - 1, 1, 12)),
  };
}

/** Whether a month is in the same calendar year as now, so its name needs no year. */
export function sameYear(month: Date, now: Date, timeZone?: string): boolean {
  return monthOf(month, "UTC").year === monthOf(now, timeZone).year;
}
