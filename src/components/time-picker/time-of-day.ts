/**
 * Times of day for the Time Picker (docs/design/components/TimePicker.md): "HH:MM" on the 24-hour
 * clock, with no date and no time zone, grouped into the four parts of the day the picker shows.
 */

/** A time of day, "HH:MM" on the 24-hour clock ("09:00", "18:30"). */
export type TimeOfDay = string;

/** The day in four quarters of six hours, from midnight: each a group of times in the picker. */
export type PartOfDay = "night" | "morning" | "afternoon" | "evening";

const PARTS: readonly PartOfDay[] = ["night", "morning", "afternoon", "evening"];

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

/** Which quarter of the day a time falls in: night before 6:00, then morning, afternoon, evening. */
export function partOfDay(minutes: number): PartOfDay {
  return PARTS[Math.min(Math.floor(minutes / 360), PARTS.length - 1)] ?? "night";
}

export interface TimeSlot {
  time: TimeOfDay;
  /** The time in the interface's language and digits ("6:30 PM", "٦:٣٠ م"). */
  words: string;
}

export interface DaySection {
  part: PartOfDay;
  slots: TimeSlot[];
}

/**
 * The times in the day's order, each written by `formatter` (which formats in UTC, so a time of day is
 * never moved by a time zone), grouped by part of the day. A time that is not "HH:MM" is left out, and
 * one given twice is shown once; a part with no times is not shown.
 */
export function daySlots(
  times: readonly TimeOfDay[],
  formatter: Intl.DateTimeFormat,
): DaySection[] {
  const known = new Map<number, TimeOfDay>();
  for (const time of times) {
    const minutes = minutesOf(time);
    if (minutes !== null && !known.has(minutes)) known.set(minutes, time);
  }
  const sections: DaySection[] = [];
  for (const [minutes, time] of [...known].toSorted(([a], [b]) => a - b)) {
    const part = partOfDay(minutes);
    let section = sections.at(-1);
    if (section?.part !== part) {
      section = { part, slots: [] };
      sections.push(section);
    }
    section.slots.push({
      time,
      words: formatter.format(Date.UTC(2000, 0, 1, Math.floor(minutes / 60), minutes % 60)),
    });
  }
  return sections;
}
