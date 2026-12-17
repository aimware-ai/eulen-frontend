import type { MessageId } from "../../lib/i18n/messages";

/**
 * The new chat's opening line by the time of day (20-chat.md §4.4): a short greeting or a nudge to start,
 * in the mood of the hour on the student's own clock. The parts are bands of the local clock, not the
 * sun's real hours, which would need where the student is; so no line says the sun is up or down.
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

/** Where each part begins, in minutes after midnight, in the day's order. */
const STARTS: readonly (readonly [DayPart, number])[] = [
  ["preSunrise", 4 * 60],
  ["sunrise", 5 * 60 + 30],
  ["morning", 7 * 60],
  ["midday", 11 * 60 + 30],
  ["lateAfternoon", 14 * 60 + 30],
  ["sunset", 17 * 60 + 30],
  ["evening", 19 * 60],
  ["lateNight", 23 * 60],
];

const DAY = 24 * 60;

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

function minutesOf(date: Date): number | null {
  const minutes = date.getHours() * 60 + date.getMinutes();
  return Number.isFinite(minutes) ? minutes : null;
}

/** The part of the day a moment falls in on the local clock, or null when the time cannot be read. */
export function dayPartOf(date: Date): DayPart | null {
  const minutes = minutesOf(date);
  if (minutes === null) return null;
  let part: DayPart = "lateNight";
  for (const [name, start] of STARTS) if (minutes >= start) part = name;
  return part;
}

/**
 * The opening line for a moment: one of its part's lines, chosen by `random` (0 to under 1), or the
 * fallback when the time cannot be read.
 */
export function greetingFor(date: Date, random: number = Math.random()): MessageId {
  const part = dayPartOf(date);
  if (part === null) return FALLBACK_GREETING;
  const lines = GREETINGS[part];
  const index = Math.min(lines.length - 1, Math.max(0, Math.floor(random * lines.length)));
  return lines[index] ?? FALLBACK_GREETING;
}

/** Milliseconds from a moment until the next part begins, or null when the time cannot be read. */
export function untilNextPart(date: Date): number | null {
  const minutes = minutesOf(date);
  if (minutes === null) return null;
  const next =
    STARTS.map(([, start]) => start).find((start) => start > minutes) ?? DAY + STARTS[0]![1];
  const seconds = date.getSeconds() + date.getMilliseconds() / 1000;
  return Math.max(0, ((next - minutes) * 60 - seconds) * 1000);
}
