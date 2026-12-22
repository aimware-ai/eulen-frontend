import type { MessageId } from "../../lib/i18n/messages";

/**
 * The new chat's opening line by the time of day (20-chat.md §4.4): a short greeting or a nudge to start,
 * in the mood of the hour on the student's own clock. The parts are bands of the local clock, not the
 * sun's real hours, which would need where the student is; so no line says the sun is up or down.
 *
 * **The student's clock is their account's time zone** (`users.timezone`), the one the Dashboard's day
 * and the streak are counted in, so the greeting and the Dashboard never disagree about the day; this
 * device's clock where the account has none, or names one this browser does not know.
 */
export type DayPart =
  | "preSunrise"
  | "sunrise"
  | "morning"
  | "midday"
  | "lateAfternoon"
  | "sunset"
  | "evening"
  | "lateNight";

/**
 * Where each part begins, in minutes after midnight, in the day's order. Midday begins at noon, since
 * one of its lines says "Good afternoon": no line may say what the clock does not.
 */
const STARTS: readonly (readonly [DayPart, number])[] = [
  ["preSunrise", 4 * 60],
  ["sunrise", 5 * 60 + 30],
  ["morning", 7 * 60],
  ["midday", 12 * 60],
  ["lateAfternoon", 14 * 60 + 30],
  ["sunset", 17 * 60 + 30],
  ["evening", 19 * 60],
  ["lateNight", 23 * 60],
];

/** The line shown when the time cannot be read. */
export const FALLBACK_GREETING: MessageId = "chat.newChat.title";

const GREETINGS: Record<DayPart, readonly MessageId[]> = {
  preSunrise: [
    "chat.newChat.preSunrise.1",
    "chat.newChat.preSunrise.2",
    "chat.newChat.preSunrise.3",
  ],
  sunrise: ["chat.newChat.sunrise.1", "chat.newChat.sunrise.2", "chat.newChat.sunrise.3"],
  morning: ["chat.newChat.morning.1", "chat.newChat.morning.2", "chat.newChat.morning.3"],
  midday: ["chat.newChat.midday.1", "chat.newChat.midday.2", "chat.newChat.midday.3"],
  lateAfternoon: [
    "chat.newChat.lateAfternoon.1",
    "chat.newChat.lateAfternoon.2",
    "chat.newChat.lateAfternoon.3",
  ],
  sunset: ["chat.newChat.sunset.1", "chat.newChat.sunset.2", "chat.newChat.sunset.3"],
  evening: ["chat.newChat.evening.1", "chat.newChat.evening.2", "chat.newChat.evening.3"],
  lateNight: ["chat.newChat.lateNight.1", "chat.newChat.lateNight.2", "chat.newChat.lateNight.3"],
};

/**
 * The lines that greet the student directly, each with its form that names them ("Good evening" →
 * "Good evening, {name}"). Only a salutation takes a name: a question or a remark ("Still up? I'm
 * here.", "Evening study session?") reads unnaturally with one, so those lines have no named form.
 */
const NAMED: Partial<Record<MessageId, MessageId>> = {
  "chat.newChat.sunrise.1": "chat.newChat.named.morning",
  "chat.newChat.morning.1": "chat.newChat.named.morning",
  "chat.newChat.midday.1": "chat.newChat.named.afternoon",
  "chat.newChat.lateAfternoon.1": "chat.newChat.named.afternoon",
  "chat.newChat.sunset.1": "chat.newChat.named.evening",
  "chat.newChat.evening.1": "chat.newChat.named.evening",
};

/** A line's form that names the student (with a `{name}` placeholder), or null where it has none. */
export function namedGreeting(line: MessageId): MessageId | null {
  return NAMED[line] ?? null;
}

/**
 * The zone to read the clock in: the account's when this browser knows it, otherwise `undefined`, which
 * `Intl` reads as this device's own. The backend only stores real zones, but a browser's zone data can
 * be older than the server's, and a zone it cannot read must not take the new chat down with it.
 */
export function clockZone(timeZone: string | null | undefined): string | undefined {
  if (timeZone == null || timeZone === "") return undefined;
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone }).resolvedOptions().timeZone;
  } catch (error) {
    if (error instanceof RangeError) return undefined;
    throw error;
  }
}

/** The calendar and clock a moment shows in a zone (the device's when `undefined`). */
interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function wallClockOf(date: Date, timeZone: string | undefined): WallClock | null {
  if (!Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
    second: value("second"),
  };
}

/** A wall clock read as if it were UTC: the difference from the real instant is the zone's offset. */
function asUtc(wall: WallClock, milliseconds: number): number {
  return Date.UTC(
    wall.year,
    wall.month - 1,
    wall.day,
    wall.hour,
    wall.minute,
    wall.second,
    milliseconds,
  );
}

/** The part of the day a moment falls in on the student's clock, or null when the time cannot be read. */
export function dayPartOf(date: Date, timeZone?: string): DayPart | null {
  const wall = wallClockOf(date, timeZone);
  if (wall === null) return null;
  const minutes = wall.hour * 60 + wall.minute;
  let part: DayPart = "lateNight";
  for (const [name, start] of STARTS) if (minutes >= start) part = name;
  return part;
}

/**
 * The opening line for a moment on the student's clock: one of its part's lines, chosen by `random`
 * (0 to under 1), or the fallback when the time cannot be read.
 */
export function greetingFor(
  date: Date,
  timeZone?: string,
  random: number = Math.random(),
): MessageId {
  const part = dayPartOf(date, timeZone);
  if (part === null) return FALLBACK_GREETING;
  const lines = GREETINGS[part];
  const index = Math.min(lines.length - 1, Math.max(0, Math.floor(random * lines.length)));
  return lines[index] ?? FALLBACK_GREETING;
}

/**
 * Milliseconds from a moment until the next part begins on the student's clock, or null when the time
 * cannot be read. The next part's first minute is found on that clock's calendar and then corrected by
 * any change of the zone's offset in between, so a change of the clock (to or from summer time) moves
 * the edge with the clock, rather than by a count of minutes the clock no longer keeps.
 */
export function untilNextPart(date: Date, timeZone?: string): number | null {
  const wall = wallClockOf(date, timeZone);
  if (wall === null) return null;
  const minutes = wall.hour * 60 + wall.minute;
  const later = STARTS.map(([, start]) => start).find((start) => start > minutes);
  const start = later ?? STARTS[0]![1];
  const milliseconds = date.getUTCMilliseconds();
  const nowOnClock = asUtc(wall, milliseconds);
  const edgeOnClock = Date.UTC(
    wall.year,
    wall.month - 1,
    wall.day + (later === undefined ? 1 : 0),
    Math.floor(start / 60),
    start % 60,
  );
  const span = edgeOnClock - nowOnClock;
  // The clock's span, less however much the zone's offset moves before the edge is reached.
  const guess = new Date(date.getTime() + span);
  const guessWall = wallClockOf(guess, timeZone);
  if (guessWall === null) return Math.max(0, span);
  const shift =
    asUtc(guessWall, guess.getUTCMilliseconds()) - guess.getTime() - (nowOnClock - date.getTime());
  return Math.max(0, span - shift);
}
