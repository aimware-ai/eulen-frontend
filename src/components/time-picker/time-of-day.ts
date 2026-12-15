/**
 * Times of day for the Time Picker (docs/design/components/TimePicker.md): "HH:MM" on the 24-hour
 * clock, with no date and no time zone, and the clock face its columns show in the interface's
 * language: its hours, its minutes and, where its clock has them, AM and PM.
 */

/** A time of day, "HH:MM" on the 24-hour clock ("09:00", "18:30"). */
export type TimeOfDay = string;

/** Minutes between the Minute column's choices. */
export const MINUTE_STEP = 5;

const PATTERN = /^(\d{2}):(\d{2})$/u;

/** The time's minutes after midnight, or `null` when it is not a real "HH:MM" time. */
export function minutesOf(time: TimeOfDay): number | null {
  const match = PATTERN.exec(time);
  if (match === null) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

const pad = (value: number) => String(value).padStart(2, "0");

/** The "HH:MM" of a count of minutes after midnight. */
export function timeOf(minutes: number): TimeOfDay {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** One row of a column: the number it stands for, and how the interface writes it. */
export interface Choice {
  value: number;
  words: string;
}

/** A locale's clock, as the picker's columns show it. */
export interface ClockFace {
  /**
   * The Hour column. On a 12-hour clock its values are the hours of a half day (0 to 11), written as
   * the clock writes them ("12", "1" … "11"); on a 24-hour clock, 0 to 23.
   */
  hours: Choice[];
  /** AM then PM (values 0 and 1), in the locale's words, or `null` where its clock has none. */
  periods: Choice[] | null;
  /** Whether the locale writes AM or PM before the time, rather than after it. */
  periodFirst: boolean;
  /** A minute in the locale's digits, two figures ("05", "٠٥"). */
  minute: (minute: number) => string;
  /** A whole time in the locale's words ("6:30 PM", "٦:٣٠ م"). */
  words: (minutes: number) => string;
}

/** A moment at `minutes` past midnight, UTC, on a day with no clock change. */
const at = (minutes: number) => Date.UTC(2000, 0, 1, Math.floor(minutes / 60), minutes % 60);

/**
 * The clock of `locale`, read from its own formatting rather than assumed: whether it has AM and PM,
 * where they go, and its digits. It formats in UTC, so a time of day is never moved by a time zone.
 */
export function clockFace(locale: string): ClockFace {
  const format = new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone: "UTC" });
  const parts = (minutes: number) => format.formatToParts(at(minutes));
  const part = (minutes: number, type: Intl.DateTimeFormatPartTypes) =>
    parts(minutes).find((each) => each.type === type)?.value ?? "";

  const types = parts(0).map((each) => each.type);
  const twelve = types.includes("dayPeriod");
  return {
    hours: Array.from({ length: twelve ? 12 : 24 }, (_, hour) => ({
      value: hour,
      words: part(hour * 60, "hour"),
    })),
    periods: twelve
      ? [0, 1].map((period) => ({ value: period, words: part(period * 12 * 60, "dayPeriod") }))
      : null,
    periodFirst: twelve && types.indexOf("dayPeriod") < types.indexOf("hour"),
    minute: (minute) => part(minute, "minute"),
    words: (minutes) => format.format(at(minutes)),
  };
}

/**
 * The Minute column's values: every `MINUTE_STEP` minutes of the hour, and `own` among them where the
 * time already chosen falls between two (a task saved at 7:07 keeps its 07).
 */
export function minuteChoices(own: number | null): number[] {
  const steps = Array.from({ length: 60 / MINUTE_STEP }, (_, index) => index * MINUTE_STEP);
  if (own === null || own % MINUTE_STEP === 0) return steps;
  return [...steps, own].toSorted((a, b) => a - b);
}
