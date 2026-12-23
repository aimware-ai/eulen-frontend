import { createIntl } from "react-intl";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../../lib/i18n/locales";
import { MESSAGES as APP_MESSAGES } from "../../lib/i18n/messages";
import type { Task } from "./api";
import { TASKS_MESSAGES, type MessageId } from "./messages";
import {
  definitionOf,
  preparationRuns,
  repeatOf,
  ruleOf,
  scheduleWords,
  wallClock,
  whenOf,
} from "./schedule";

function intlFor(locale: "en" | "ar") {
  return createIntl({
    locale: LOCALES[locale].intlLocale,
    messages: { ...APP_MESSAGES[locale], ...TASKS_MESSAGES[locale] },
    onError: (error) => {
      throw error;
    },
  });
}

function wordsFor(locale: "en" | "ar") {
  const intl = intlFor(locale);
  const format = (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  return { intl, format };
}

function task(overrides: Partial<Task> = {}): Task {
  return {
    id: "8d3c2b1a-0f9e-4d8c-9b7a-6f5e4d3c2b1a",
    kind: "recurring_monitoring",
    instruction: "Watch the syllabus",
    status: "active",
    schedule_kind: "recurring",
    timezone: "Asia/Amman",
    rrule: "FREQ=DAILY;BYHOUR=9;BYMINUTE=0;BYSECOND=0",
    next_run_at: "2026-12-10T06:00:00Z",
    upcoming_runs: [],
    deadline_at: null,
    prepare_before_minutes: 1440,
    skills: [],
    consecutive_failures: 0,
    check_credits: null,
    thread_id: null,
    course_id: null,
    monitoring_target_url: null,
    created_at: null,
    last_run_at: null,
    ...overrides,
  };
}

describe("rules", () => {
  it("builds every-day and weekday rules in whole minutes, days in a stable order", () => {
    expect(ruleOf({ frequency: "daily", days: [], time: "09:30" })).toBe(
      "FREQ=DAILY;BYHOUR=9;BYMINUTE=30;BYSECOND=0",
    );
    expect(ruleOf({ frequency: "weekly", days: [4, 1, 4], time: "18:00" })).toBe(
      "FREQ=WEEKLY;BYDAY=MO,TH;BYHOUR=18;BYMINUTE=0;BYSECOND=0",
    );
  });

  it("reads back what it builds, and nothing it cannot show", () => {
    const weekly = { frequency: "weekly", days: [1, 4], time: "18:00" } as const;
    expect(repeatOf(ruleOf(weekly))).toEqual(weekly);
    expect(repeatOf("RRULE:FREQ=DAILY;BYHOUR=7;BYMINUTE=5")).toEqual({
      frequency: "daily",
      days: [],
      time: "07:05",
    });
    expect(repeatOf("FREQ=DAILY;INTERVAL=2;BYHOUR=9;BYMINUTE=0")).toBeNull();
    expect(repeatOf("FREQ=HOURLY;BYMINUTE=0")).toBeNull();
    expect(repeatOf("FREQ=WEEKLY;BYDAY=XX;BYHOUR=9;BYMINUTE=0")).toBeNull();
    expect(repeatOf("FREQ=DAILY;BYHOUR=9,17;BYMINUTE=0")).toBeNull();
    expect(repeatOf("not a rule")).toBeNull();
  });

  it("refuses to build a rule from something that is not a time", () => {
    expect(() => ruleOf({ frequency: "daily", days: [], time: "25:00" })).toThrow(
      "Not a time of day: 25:00",
    );
  });
});

describe("the backend's fields", () => {
  it("sends a day and time on the task's clock, without an offset, for the backend to place", () => {
    expect(definitionOf({ mode: "at", date: "2027-01-12", time: "10:00" })).toEqual({
      schedule_kind: "deadline",
      rrule: null,
      deadline_at: "2027-01-12T10:00:00",
      prepare_before: "at_deadline",
      run_now: false,
    });
  });

  it("runs now as a one-time task with no deadline", () => {
    expect(definitionOf({ mode: "now" })).toMatchObject({
      schedule_kind: "deadline",
      deadline_at: null,
      rrule: null,
      run_now: true,
    });
  });

  it("prepares once ahead of a deadline, or on a schedule bounded by it", () => {
    expect(
      definitionOf({
        mode: "deadline",
        date: "2027-01-12",
        time: "10:00",
        lead: "three_days",
        repeat: null,
      }),
    ).toEqual({
      schedule_kind: "deadline",
      rrule: null,
      deadline_at: "2027-01-12T10:00:00",
      prepare_before: "three_days",
      run_now: false,
    });
    expect(
      definitionOf({
        mode: "deadline",
        date: "2027-01-12",
        time: "10:00",
        lead: "one_day",
        repeat: { frequency: "daily", days: [], time: "20:00" },
      }),
    ).toMatchObject({
      schedule_kind: "recurring",
      rrule: "FREQ=DAILY;BYHOUR=20;BYMINUTE=0;BYSECOND=0",
      deadline_at: "2027-01-12T10:00:00",
    });
  });
});

describe("a preparation's runs", () => {
  const exam = { mode: "deadline", date: "2027-01-12", time: "10:00", repeat: null } as const;
  const early = { date: "2026-12-22", time: "12:00" };

  it("runs at its lead and at each shorter one in days, and once for a lead of a day or less", () => {
    expect(preparationRuns({ ...exam, lead: "one_week" }, early)).toEqual([
      "2027-01-05",
      "2027-01-09",
      "2027-01-11",
    ]);
    expect(preparationRuns({ ...exam, lead: "three_days" }, early)).toEqual([
      "2027-01-09",
      "2027-01-11",
    ]);
    expect(preparationRuns({ ...exam, lead: "one_day" }, early)).toEqual(["2027-01-11"]);
    expect(preparationRuns({ ...exam, lead: "one_hour" }, early)).toEqual(["2027-01-12"]);
    expect(preparationRuns({ ...exam, lead: "at_deadline" }, early)).toEqual(["2027-01-12"]);
  });

  it("runs once right away where the start has passed, then what is still ahead", () => {
    const now = { date: "2027-01-10", time: "12:00" };
    expect(preparationRuns({ ...exam, lead: "one_week" }, now)).toEqual([null, "2027-01-11"]);
    expect(preparationRuns({ ...exam, lead: "one_day" }, { ...now, date: "2027-01-11" })).toEqual([
      null,
    ]);
  });

  it("waits for a run less than half a day away instead of running right away too", () => {
    const now = { date: "2027-01-10", time: "23:30" };
    expect(preparationRuns({ ...exam, lead: "one_week" }, now)).toEqual(["2027-01-11"]);
  });

  it("goes on with what is ahead once it has run, and starts again only for a moved deadline", () => {
    const now = { date: "2027-01-10", time: "12:00" };
    const last = { date: "2027-01-11", time: "20:00" };
    const begun = { begun: true, moved: false };
    expect(preparationRuns({ ...exam, lead: "one_week" }, now, begun)).toEqual(["2027-01-11"]);
    expect(preparationRuns({ ...exam, lead: "one_week" }, last, begun)).toEqual([]);
    expect(
      preparationRuns({ ...exam, lead: "one_week" }, last, { begun: true, moved: true }),
    ).toEqual([null]);
  });

  it("says no run for a deadline that has passed, or none chosen", () => {
    expect(
      preparationRuns({ ...exam, lead: "one_week" }, { date: "2027-01-12", time: "10:00" }),
    ).toEqual([]);
    expect(preparationRuns({ ...exam, date: "", lead: "one_week" }, early)).toEqual([]);
  });
});

describe("a task's schedule, read back", () => {
  it("reads an instant on the task's own clock, across the date line", () => {
    expect(wallClock("2026-12-31T22:30:00Z", "Asia/Amman")).toEqual({
      date: "2027-01-01",
      time: "01:30",
    });
    expect(wallClock("2027-03-14T09:00:00Z", "America/New_York")).toEqual({
      date: "2027-03-14",
      time: "05:00",
    });
  });

  it("recognizes each kind's schedules, and a custom one as such", () => {
    expect(whenOf(task())).toEqual({
      mode: "repeat",
      repeat: { frequency: "daily", days: [], time: "09:00" },
    });
    const prep = task({
      kind: "deadline_prep",
      schedule_kind: "deadline",
      rrule: null,
      deadline_at: "2027-01-12T08:00:00Z",
      prepare_before_minutes: 60,
    });
    expect(whenOf(prep)).toEqual({
      mode: "deadline",
      date: "2027-01-12",
      time: "11:00",
      lead: "one_hour",
      repeat: null,
    });
    expect(
      whenOf(task({ kind: "parallel_research", schedule_kind: "deadline", rrule: null })),
    ).toEqual({ mode: "now" });
    expect(whenOf(task({ rrule: "FREQ=MINUTELY;INTERVAL=30" }))).toBeNull();
    expect(
      whenOf(
        task({
          kind: "deadline_prep",
          rrule: null,
          deadline_at: "2027-01-12T08:00:00Z",
          prepare_before_minutes: 17,
        }),
      ),
    ).toBeNull();
  });
});

describe("in words", () => {
  it("says a schedule in English and Arabic, with the interface's digits", () => {
    const en = wordsFor("en");
    const ar = wordsFor("ar");
    const weekly = task({ rrule: "FREQ=WEEKLY;BYDAY=MO,TH;BYHOUR=9;BYMINUTE=0;BYSECOND=0" });
    expect(scheduleWords(en.intl, en.format, weekly)).toBe("Every Monday and Thursday at 9:00 AM");
    expect(scheduleWords(ar.intl, ar.format, weekly)).toMatch(
      /^أيام الاثنين والخميس، الساعة ٩:٠٠/u,
    );
    expect(scheduleWords(en.intl, en.format, task({ rrule: "FREQ=MINUTELY" }))).toBe(
      "On a custom schedule",
    );
    expect(
      scheduleWords(
        en.intl,
        en.format,
        task({ kind: "parallel_research", schedule_kind: "deadline", rrule: null }),
      ),
    ).toBe("Once, right away");
  });

  it("says a lead before its deadline in both languages", () => {
    const prep = task({
      kind: "deadline_prep",
      schedule_kind: "deadline",
      rrule: null,
      deadline_at: "2027-01-12T08:00:00Z",
      prepare_before_minutes: 1440,
    });
    const en = wordsFor("en");
    const ar = wordsFor("ar");
    expect(scheduleWords(en.intl, en.format, prep)).toMatch(/^Once, 1 day before Jan 12, 2027/u);
    expect(scheduleWords(ar.intl, ar.format, prep)).toMatch(/^مرة واحدة، قبل يوم من/u);
    // Several runs: where they start, never "once".
    const week = { ...prep, prepare_before_minutes: 7 * 24 * 60 };
    expect(scheduleWords(en.intl, en.format, week)).toMatch(/^From 1 week before Jan 12, 2027/u);
    expect(scheduleWords(ar.intl, ar.format, week)).toMatch(/^ابتداءً قبل أسبوع من/u);
  });
});
