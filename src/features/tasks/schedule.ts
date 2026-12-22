import type { IntlShape } from "react-intl";
import type { IsoDate, Weekday } from "../../components/date-picker";
import {
  LEAD_MINUTES,
  leadOf,
  type PreparationLead,
  type Task,
  type TaskDefinition,
  type TaskKind,
} from "./api";
import type { MessageId } from "./messages";

/**
 * A task's schedule as the student chooses it, the rule and fields the backend takes for it, and the same
 * schedule read back from a task and said in words (30-council-and-tasks.md §6.1, §6.3, K14). The backend
 * proves every rule (the five-minute floor, the clocks' changes); nothing here checks them.
 */

/** A time of day as the form holds it: `HH:MM`, 24-hour. */
export type TimeOfDay = string;

/** Every day, or on chosen weekdays (0 Sunday to 6 Saturday), at a time. */
export interface Repeat {
  frequency: "daily" | "weekly";
  days: readonly Weekday[];
  time: TimeOfDay;
}

/** When a task runs, by what the student chose (§6.1). */
export type When =
  | { mode: "repeat"; repeat: Repeat }
  | { mode: "at"; date: IsoDate; time: TimeOfDay }
  | { mode: "now" }
  | {
      mode: "deadline";
      date: IsoDate;
      time: TimeOfDay;
      lead: PreparationLead;
      repeat: Repeat | null;
    };

/** The modes each kind offers, in the order the form shows them. */
export const MODES: Readonly<Record<TaskKind, readonly When["mode"][]>> = {
  recurring_monitoring: ["repeat"],
  deadline_prep: ["deadline"],
  parallel_research: ["now", "at", "repeat"],
};

const RRULE_DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const;

/** Every weekday, Sunday first, as the date picker numbers them. */
export const WEEKDAYS: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6];

/** A day's number as a weekday, or `null` outside 0–6. */
export function weekdayOf(day: number): Weekday | null {
  return WEEKDAYS.find((each) => each === day) ?? null;
}

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** A time's hour and minute, or `null` for one that is not `HH:MM`. */
export function partsOf(time: TimeOfDay): { hour: number; minute: number } | null {
  const match = TIME.exec(time);
  if (match === null) return null;
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** The RFC 5545 rule for a repeat: whole minutes, on the days chosen. */
export function ruleOf(repeat: Repeat): string {
  const time = partsOf(repeat.time);
  if (time === null) throw new Error(`Not a time of day: ${repeat.time}`);
  const at = `BYHOUR=${time.hour};BYMINUTE=${time.minute};BYSECOND=0`;
  if (repeat.frequency === "daily") return `FREQ=DAILY;${at}`;
  const days = [...new Set(repeat.days)].toSorted((a, b) => a - b).map((day) => RRULE_DAYS[day]);
  return `FREQ=WEEKLY;BYDAY=${days.join(",")};${at}`;
}

/**
 * A rule's repeat, when it is one the form can show: every day or on weekdays, at one time, with nothing
 * else. Any other rule (an interval, a count, several times) is `null`: shown as a custom schedule.
 */
export function repeatOf(rule: string): Repeat | null {
  const parts = new Map<string, string>();
  for (const part of rule.replace(/^RRULE:/i, "").split(";")) {
    const [name, value] = part.split("=");
    if (name === undefined || value === undefined || name === "") return null;
    parts.set(name.toUpperCase(), value.toUpperCase());
  }
  const frequency = parts.get("FREQ");
  const hour = Number(parts.get("BYHOUR"));
  const minute = Number(parts.get("BYMINUTE"));
  const known = new Set(["FREQ", "BYDAY", "BYHOUR", "BYMINUTE", "BYSECOND"]);
  if ([...parts.keys()].some((name) => !known.has(name))) return null;
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour > 23 || minute > 59) return null;
  if ((parts.get("BYSECOND") ?? "0") !== "0") return null;
  const time = `${pad(hour)}:${pad(minute)}`;
  if (frequency === "DAILY" && !parts.has("BYDAY")) return { frequency: "daily", days: [], time };
  if (frequency !== "WEEKLY") return null;
  const days = (parts.get("BYDAY") ?? "")
    .split(",")
    .map((day) => weekdayOf((RRULE_DAYS as readonly string[]).indexOf(day)));
  const chosen = days.filter((day): day is Weekday => day !== null);
  if (chosen.length === 0 || chosen.length !== days.length) return null;
  return { frequency: "weekly", days: chosen, time };
}

/** An instant's day and time of day on the clock of `timeZone`. */
export function wallClock(instant: string, timeZone: string): { date: IsoDate; time: TimeOfDay } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((each) => each.type === type)?.value ?? "00";
  return {
    date: `${part("year")}-${part("month")}-${part("day")}`,
    time: `${part("hour")}:${part("minute")}`,
  };
}

/** The day and time now on the clock of `timeZone`. */
export function nowIn(timeZone: string): { date: IsoDate; time: TimeOfDay } {
  return wallClock(new Date().toISOString(), timeZone);
}

/** A day and a time on the task's own clock, as the backend reads one without an offset (§14.2). */
function localInstant(date: IsoDate, time: TimeOfDay): string {
  return `${date}T${time}:00`;
}

/** The schedule's fields for the backend, and whether it runs now. */
export function definitionOf(when: When): Pick<
  TaskDefinition,
  "schedule_kind" | "rrule" | "deadline_at" | "prepare_before"
> & {
  run_now: boolean;
} {
  switch (when.mode) {
    case "repeat":
      return {
        schedule_kind: "recurring",
        rrule: ruleOf(when.repeat),
        deadline_at: null,
        prepare_before: "one_day",
        run_now: false,
      };
    case "at":
      return {
        schedule_kind: "deadline",
        rrule: null,
        deadline_at: localInstant(when.date, when.time),
        prepare_before: "at_deadline",
        run_now: false,
      };
    case "now":
      return {
        schedule_kind: "deadline",
        rrule: null,
        deadline_at: null,
        prepare_before: "at_deadline",
        run_now: true,
      };
    default:
      return when.repeat === null
        ? {
            schedule_kind: "deadline",
            rrule: null,
            deadline_at: localInstant(when.date, when.time),
            prepare_before: when.lead,
            run_now: false,
          }
        : {
            schedule_kind: "recurring",
            rrule: ruleOf(when.repeat),
            deadline_at: localInstant(when.date, when.time),
            prepare_before: when.lead,
            run_now: false,
          };
  }
}

/** A task's schedule as the form shows it, or `null` for a rule the form cannot show (custom). */
export function whenOf(task: Task): When | null {
  const kind = task.kind;
  const deadline = task.deadline_at === null ? null : wallClock(task.deadline_at, task.timezone);
  if (task.rrule !== null) {
    const repeat = repeatOf(task.rrule);
    if (repeat === null) return null;
    if (kind === "deadline_prep" && deadline !== null) {
      return {
        mode: "deadline",
        ...deadline,
        lead: leadOf(task.prepare_before_minutes) ?? "one_day",
        repeat,
      };
    }
    return deadline === null ? { mode: "repeat", repeat } : null;
  }
  if (deadline === null) return { mode: "now" };
  if (kind === "deadline_prep") {
    const lead = leadOf(task.prepare_before_minutes);
    return lead === null ? null : { mode: "deadline", ...deadline, lead, repeat: null };
  }
  return task.prepare_before_minutes === 0 ? { mode: "at", ...deadline } : null;
}

/** The leads in days: preparation runs at its own and at each shorter one (`deadline_prep`, §6.1). */
const LEAD_DAYS = [7, 3, 1] as const;

const DAY_MINUTES = 24 * 60;

/**
 * When a preparation will run (§6.1): 7, 3 and 1 days before for a week's lead, 3 and 1 for three days',
 * once for a shorter one. Where the start has passed, once right away (null) unless the next is within
 * half a day, then what is still ahead. A task that has already run (`begun`) goes on with what is ahead,
 * and starts again only for a deadline that `moved` with nothing left before it. Said before saving; the
 * saved task's own runs (`upcoming_runs`) are the backend's. `now` is the task's clock.
 */
export function preparationRuns(
  when: Extract<When, { mode: "deadline" }>,
  now: { date: IsoDate; time: TimeOfDay },
  { begun, moved }: { begun: boolean; moved: boolean } = { begun: false, moved: false },
): (IsoDate | null)[] {
  const minutesAt = (date: IsoDate, time: TimeOfDay) => Date.parse(`${date}T${time}Z`) / 60_000;
  const deadline = minutesAt(when.date, when.time);
  const current = minutesAt(now.date, now.time);
  if (Number.isNaN(deadline) || deadline <= current) return [];
  const lead = LEAD_MINUTES[when.lead];
  const later = LEAD_DAYS.map((days) => days * DAY_MINUTES).filter((minutes) => minutes < lead);
  const starts = [lead, ...later].map((minutes) => deadline - minutes);
  const ahead = starts.filter((start) => start > current);
  const days = ahead.map((start) => new Date(start * 60_000).toISOString().slice(0, 10));
  const [next] = ahead;
  const startsNow =
    ahead.length < starts.length &&
    (next === undefined ? !begun || moved : !begun && next - current > DAY_MINUTES / 2);
  return startsNow ? [null, ...days] : days;
}

// ---------- In words ----------

type Format = (id: MessageId, values?: Record<string, string | number>) => string;

/** A time of day in the interface's words and digits, as written: no time zone can move it. */
function timeWords(intl: IntlShape, time: TimeOfDay): string {
  const parts = partsOf(time);
  if (parts === null) return time;
  return intl.formatTime(Date.UTC(2000, 0, 1, parts.hour, parts.minute), {
    timeStyle: "short",
    timeZone: "UTC",
  });
}

/** A weekday's name: 2024-01-07 was a Sunday, so day `n` is `n` days after it. */
export function dayName(intl: IntlShape, day: Weekday, width: "long" | "short" = "long"): string {
  return intl.formatDate(Date.UTC(2024, 0, 7 + day, 12), { weekday: width, timeZone: "UTC" });
}

/** An instant as a day and time on the task's clock. */
export function instantWords(intl: IntlShape, instant: string, timeZone: string): string {
  return intl.formatDate(instant, { dateStyle: "medium", timeStyle: "short", timeZone });
}

function repeatWords(intl: IntlShape, format: Format, repeat: Repeat): string {
  const time = timeWords(intl, repeat.time);
  if (repeat.frequency === "daily") return format("tasks.when.daily", { time });
  const days = intl.formatList(
    repeat.days.map((day) => dayName(intl, day)),
    { type: "conjunction" },
  );
  return format("tasks.when.weekly", { days, time });
}

const LEAD_WORDS: Readonly<Record<Exclude<PreparationLead, "at_deadline">, MessageId>> = {
  one_hour: "tasks.lead.oneHour",
  one_day: "tasks.lead.oneDay",
  three_days: "tasks.lead.threeDays",
  one_week: "tasks.lead.oneWeek",
};

/** A lead in words: "1 day before", "At the deadline". */
export function leadWords(format: Format, lead: PreparationLead): string {
  return lead === "at_deadline" ? format("tasks.lead.atDeadline") : format(LEAD_WORDS[lead]);
}

/** A task's schedule in a sentence (§6.2): "Every Monday and Thursday at 09:00". */
export function scheduleWords(intl: IntlShape, format: Format, task: Task): string {
  const when = whenOf(task);
  if (when === null) return format("tasks.when.custom");
  const deadline =
    task.deadline_at === null ? "" : instantWords(intl, task.deadline_at, task.timezone);
  switch (when.mode) {
    case "repeat":
      return repeatWords(intl, format, when.repeat);
    case "at":
      return format("tasks.when.at", { when: deadline });
    case "now":
      return format("tasks.when.now");
    default:
      if (when.repeat !== null) {
        return format("tasks.when.until", {
          schedule: repeatWords(intl, format, when.repeat),
          deadline,
        });
      }
      if (when.lead === "at_deadline") return format("tasks.when.atDeadline", { deadline });
      return format(
        LEAD_MINUTES[when.lead] > DAY_MINUTES ? "tasks.when.from" : "tasks.when.before",
        { lead: leadWords(format, when.lead), deadline },
      );
  }
}
