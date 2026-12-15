/**
 * Dates without a time of day, for the Date Picker (docs/design/components/DatePicker.md). A date is
 * written as an ISO 8601 calendar date ("2026-12-02"), the form a form submits and the backend's instants
 * begin with, and counted inside as whole days since 1 January 1970. Every date is a day of the Gregorian
 * calendar in UTC, so no time zone or daylight-saving change can move it to another day.
 */

/** A calendar date, "YYYY-MM-DD". */
export type IsoDate = string;

/** The first and last day of a range, in order. */
export interface DateRange {
  start: IsoDate;
  end: IsoDate;
}

/** 0 for Sunday through 6 for Saturday, as `Date.prototype.getUTCDay`. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const DAY_MS = 86_400_000;
/** The weekdays in `getUTCDay` order, so a day's number reads as a `Weekday`. */
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const satisfies readonly Weekday[];
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** The day number of a year, month (1–12) and day of the month. */
export function dayOf(year: number, month: number, day: number): number {
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS);
}

/** The day number of an ISO date, or null when the text is not a real calendar date. */
export function dayFromIso(text: string): number | null {
  const match = ISO_DATE.exec(text);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const result = dayOf(year, month, day);
  // 2026-02-30 is not a date: it would roll into March.
  const parts = partsOf(result);
  return parts.year === year && parts.month === month && parts.day === day ? result : null;
}

export function isoFromDay(dayNumber: number): IsoDate {
  return new Date(dayNumber * DAY_MS).toISOString().slice(0, 10);
}

/** The instant at the start of the day in UTC, for formatting with `timeZone: "UTC"`. */
export function instantOf(dayNumber: number): Date {
  return new Date(dayNumber * DAY_MS);
}

export function partsOf(dayNumber: number): {
  year: number;
  month: number;
  day: number;
  weekday: Weekday;
} {
  const date = instantOf(dayNumber);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    // getUTCDay is always 0 to 6.
    weekday: WEEKDAYS[date.getUTCDay()] ?? 0,
  };
}

export function daysInMonth(year: number, month: number): number {
  return dayOf(year, month + 1, 1) - dayOf(year, month, 1);
}

/** The same day of the month, `count` months on; a day the month lacks becomes its last (31 → 30). */
export function addMonths(dayNumber: number, count: number): number {
  const { year, month, day } = partsOf(dayNumber);
  const index = year * 12 + (month - 1) + count;
  const targetYear = Math.floor(index / 12);
  const targetMonth = (index % 12) + 1;
  return dayOf(targetYear, targetMonth, Math.min(day, daysInMonth(targetYear, targetMonth)));
}

/** The first day of the month the day falls in. */
export function monthStartOf(dayNumber: number): number {
  const { year, month } = partsOf(dayNumber);
  return dayOf(year, month, 1);
}

/** The day the week holding `dayNumber` starts on. */
export function weekStartOf(dayNumber: number, firstDay: Weekday): number {
  return dayNumber - ((partsOf(dayNumber).weekday - firstDay + 7) % 7);
}

/**
 * Six weeks of days around a month, from the start of the week of its first day: always six rows, so
 * the calendar keeps its height from month to month.
 */
export function monthGrid(monthStart: number, firstDay: Weekday): number[][] {
  const first = weekStartOf(monthStart, firstDay);
  return Array.from({ length: 6 }, (_row, week) =>
    Array.from({ length: 7 }, (_cell, day) => first + week * 7 + day),
  );
}

/** Today in the student's own time zone, as a day number. */
export function today(now: Date = new Date()): number {
  return dayOf(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/**
 * The first day of the week for an interface locale, from CLDR (checked against ICU 78.3's
 * `Intl.Locale.prototype.getWeekInfo`, which Firefox does not provide): Sunday for English, whose
 * default region is the United States, and Saturday for Arabic, whose default region is Egypt.
 */
export function firstDayOfWeek(locale: string): Weekday {
  return new Intl.Locale(locale).language === "ar" ? 6 : 0;
}

/** Keeps a day inside the allowed span, when there is one. */
export function clampDay(dayNumber: number, min: number | null, max: number | null): number {
  if (min !== null && dayNumber < min) return min;
  if (max !== null && dayNumber > max) return max;
  return dayNumber;
}
