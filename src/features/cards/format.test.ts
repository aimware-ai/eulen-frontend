import { createIntl } from "react-intl";
import { describe, expect, it } from "vitest";
import { when } from "./format";

const intl = createIntl({ locale: "en", messages: {} });
const at = (iso: string) => Date.parse(iso);

describe("when a review is", () => {
  const now = at("2026-12-09T23:00:00Z");

  it("counts minutes and hours within the day", () => {
    expect(when(intl, "2026-12-09T23:10:00Z", now, "UTC")).toBe("in 10 minutes");
    expect(when(intl, "2026-12-09T23:00:20Z", now, "UTC")).toBe("this minute");
  });

  it("says an hour, never sixty minutes, for what rounds up to one", () => {
    expect(when(intl, "2026-12-09T23:59:20Z", now, "UTC")).toBe("in 59 minutes");
    expect(when(intl, "2026-12-09T23:59:40Z", now, "UTC")).toBe("in 1 hour");
    // The same across midnight, and looking back.
    expect(when(intl, "2026-12-10T00:29:40Z", at("2026-12-09T23:30:00Z"), "UTC")).toBe("in 1 hour");
    expect(when(intl, "2026-12-09T22:00:20Z", now, "UTC")).toBe("1 hour ago");
  });

  it("counts calendar days in the student's time zone, not 24-hour spans", () => {
    // Six hours ahead but on the next date: tomorrow.
    expect(when(intl, "2026-12-10T05:00:00Z", now, "UTC")).toBe("tomorrow");
    // 30 hours ahead, two dates on: in 2 days.
    expect(when(intl, "2026-12-11T05:00:00Z", now, "UTC")).toBe("in 2 days");
    // In Cairo (UTC+2) 23:00Z is already the 10th: 05:00Z the 11th is tomorrow there.
    expect(when(intl, "2026-12-11T05:00:00Z", now, "Africa/Cairo")).toBe("tomorrow");
  });

  it("names the date beyond a week, with the year only when it differs", () => {
    expect(when(intl, "2026-12-25T10:00:00Z", now, "UTC")).toBe("December 25");
    expect(when(intl, "2027-01-20T10:00:00Z", now, "UTC")).toBe("January 20, 2027");
  });
});
