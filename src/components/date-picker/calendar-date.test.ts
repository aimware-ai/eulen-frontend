import { describe, expect, it } from "vitest";
import {
  addMonths,
  clampDay,
  dayFromIso,
  dayOf,
  daysInMonth,
  firstDayOfWeek,
  isoFromDay,
  monthGrid,
  monthStartOf,
  partsOf,
  today,
  weekStartOf,
} from "./calendar-date";

/** The first day of the week from the runtime's CLDR data, where it has `getWeekInfo`. */
function firstDayFromCldr(locale: string): number | undefined {
  const value: Intl.Locale & { getWeekInfo?: () => { firstDay: number } } = new Intl.Locale(locale);
  return value.getWeekInfo?.().firstDay;
}

describe("calendar dates", () => {
  it("reads and writes ISO dates, and refuses what is not a real date", () => {
    const day = dayFromIso("2026-12-02");
    expect(day).not.toBeNull();
    expect(isoFromDay(day!)).toBe("2026-12-02");
    expect(dayFromIso("1970-01-01")).toBe(0);
    expect(dayFromIso("2026-02-30")).toBeNull();
    expect(dayFromIso("2026-13-01")).toBeNull();
    expect(dayFromIso("2/12/2026")).toBeNull();
    expect(dayFromIso("")).toBeNull();
    expect(dayFromIso("2028-02-29")).not.toBeNull();
  });

  it("gives each day its year, month, day and weekday", () => {
    expect(partsOf(dayOf(2026, 12, 2))).toEqual({ year: 2026, month: 12, day: 2, weekday: 3 });
  });

  it("counts the days of each month, leap Februaries included", () => {
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2026, 12)).toBe(31);
    expect(daysInMonth(2026, 4)).toBe(30);
  });

  it("moves by months, across years, keeping the day or taking the month's last", () => {
    expect(isoFromDay(addMonths(dayOf(2026, 12, 15), 1))).toBe("2027-01-15");
    expect(isoFromDay(addMonths(dayOf(2026, 1, 31), 1))).toBe("2026-02-28");
    expect(isoFromDay(addMonths(dayOf(2026, 1, 15), -1))).toBe("2025-12-15");
    expect(isoFromDay(addMonths(dayOf(2026, 3, 31), -13))).toBe("2025-02-28");
    expect(isoFromDay(monthStartOf(dayOf(2026, 12, 31)))).toBe("2026-12-01");
  });

  it("lays out six weeks from the start of the week of the month's first day", () => {
    // December 2026 begins on a Tuesday.
    const sunday = monthGrid(dayOf(2026, 12, 1), 0);
    expect(sunday).toHaveLength(6);
    expect(sunday.every((week) => week.length === 7)).toBe(true);
    expect(isoFromDay(sunday[0]![0]!)).toBe("2026-11-29");
    expect(isoFromDay(sunday[5]![6]!)).toBe("2027-01-09");
    const saturday = monthGrid(dayOf(2026, 12, 1), 6);
    expect(isoFromDay(saturday[0]![0]!)).toBe("2026-11-28");
    // A month that begins on the week's first day starts the grid on that day.
    expect(isoFromDay(monthGrid(dayOf(2026, 11, 1), 0)[0]![0]!)).toBe("2026-11-01");
    expect(isoFromDay(weekStartOf(dayOf(2026, 12, 2), 6))).toBe("2026-11-28");
  });

  it("takes today in the student's own time zone", () => {
    expect(isoFromDay(today(new Date(2026, 11, 2, 23, 59)))).toBe("2026-12-02");
    expect(isoFromDay(today(new Date(2026, 11, 3, 0, 1)))).toBe("2026-12-03");
  });

  it("starts the week on Sunday in English and Saturday in Arabic", () => {
    expect(firstDayOfWeek("en-u-ca-gregory-nu-latn")).toBe(0);
    expect(firstDayOfWeek("ar-u-ca-gregory-nu-arab")).toBe(6);
  });

  // Where the runtime knows CLDR's week data, the table agrees with it (7 is Sunday there).
  it.runIf(firstDayFromCldr("en") !== undefined)("agrees with CLDR's week data", () => {
    expect((firstDayFromCldr("en") ?? 0) % 7).toBe(firstDayOfWeek("en"));
    expect((firstDayFromCldr("ar") ?? 0) % 7).toBe(firstDayOfWeek("ar"));
  });

  it("keeps a day inside its span", () => {
    expect(clampDay(5, 10, 20)).toBe(10);
    expect(clampDay(25, 10, 20)).toBe(20);
    expect(clampDay(15, 10, 20)).toBe(15);
    expect(clampDay(15, null, null)).toBe(15);
  });
});
