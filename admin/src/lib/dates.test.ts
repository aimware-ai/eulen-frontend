import { describe, expect, it } from "vitest";
import { calendarDay, endOfDay } from "./dates";

describe("a last day", () => {
  it("holds to its own end, where the staff member is", () => {
    const end = endOfDay("2027-06-30");
    expect([end.getFullYear(), end.getMonth(), end.getDate(), end.getHours()]).toEqual([
      2027, 5, 30, 23,
    ]);
    expect(calendarDay(end.toISOString())).toBe("2027-06-30");
  });

  it("is never made up from something that is not a date", () => {
    expect(() => endOfDay("2027-02-30")).toThrow(RangeError);
    expect(() => endOfDay("")).toThrow(RangeError);
  });
});
