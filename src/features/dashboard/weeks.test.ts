import { describe, expect, it } from "vitest";
import { dayFromIso, isoFromDay } from "../../components/date-picker/calendar-date";
import type { Activity } from "./api";
import { studyWeeks, WEEKS } from "./weeks";

/** The backend's window: today and the 62 days before it. */
function activity(today: string, days: string[]): Activity {
  const end = dayFromIso(today) ?? 0;
  return { today, since: isoFromDay(end - 62), days };
}

describe("studyWeeks", () => {
  // Thursday 10 December 2026.
  const TODAY = "2026-12-10";

  it("counts eight weeks ending with today's, each Monday to Sunday as the recap's are", () => {
    const weeks = studyWeeks(activity(TODAY, ["2026-12-06", "2026-12-07", "2026-12-10"]));
    expect(weeks).toHaveLength(WEEKS);
    const last = weeks?.at(-1);
    // Monday 7 December starts the week in progress; Sunday 6 December ends the one before.
    expect(isoFromDay(last?.start ?? 0)).toBe("2026-12-07");
    expect(last).toMatchObject({ days: 2, current: true });
    expect(weeks?.at(-2)).toMatchObject({ days: 1, current: false });
    expect(isoFromDay(weeks?.[0]?.start ?? 0)).toBe("2026-10-19");
  });

  it("keeps a Sunday in the week that began the Monday before", () => {
    const weeks = studyWeeks(activity("2026-12-13", ["2026-12-07", "2026-12-13"]));
    expect(isoFromDay(weeks?.at(-1)?.start ?? 0)).toBe("2026-12-07");
    expect(weeks?.at(-1)?.days).toBe(2);
    expect(weeks).toHaveLength(WEEKS);
  });

  it("counts a day once, and never a day outside the eight weeks or after today", () => {
    const weeks = studyWeeks(
      activity(TODAY, ["2026-10-18", "2026-10-19", "2026-10-19", "2026-12-11"]),
    );
    expect(weeks?.[0]?.days).toBe(1);
    expect(weeks?.reduce((sum, week) => sum + week.days, 0)).toBe(1);
  });

  it("fills a whole week to seven", () => {
    const days = Array.from({ length: 7 }, (_unused, index) =>
      isoFromDay((dayFromIso("2026-11-30") ?? 0) + index),
    );
    expect(studyWeeks(activity(TODAY, days))?.at(-2)?.days).toBe(7);
  });

  it("draws nothing from dates it cannot read, or a list too short to cover eight weeks", () => {
    expect(studyWeeks({ today: "2026-13-01", since: "2026-10-09", days: [] })).toBeNull();
    expect(studyWeeks({ today: TODAY, since: "2026-11-01", days: [] })).toBeNull();
  });
});
