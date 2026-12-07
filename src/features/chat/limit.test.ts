import { createIntl } from "react-intl";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../../lib/i18n/locales";
import { MESSAGES } from "../../lib/i18n/messages";
import { limitMessage } from "./limit";

function intlFor(locale: "en" | "ar") {
  return createIntl({
    locale: LOCALES[locale].intlLocale,
    messages: MESSAGES[locale],
    timeZone: "UTC",
    onError: (error) => {
      throw error;
    },
  });
}

const now = new Date("2026-12-07T10:00:00Z");

describe("when a limit lifts, in the composer's block", () => {
  it("names the time alone when the limit lifts later today", () => {
    expect(limitMessage(intlFor("en"), "general", new Date("2026-12-07T16:20:00Z"), now)).toBe(
      "You’re out of messages for now. You can go on at 4:20 PM.",
    );
  });

  it("names the day too when the five-day window lifts on another day", () => {
    // The 5-day window refills over days (eulen-backend accounts/buckets.py reset_at): a time alone
    // would tell the student they can go on this afternoon.
    const message = limitMessage(intlFor("en"), "general", new Date("2026-12-10T09:05:00Z"), now);
    expect(message).toContain("9:05 AM");
    expect(message).toContain("Thursday, December 10");
  });

  it("does the same for web searches", () => {
    const message = limitMessage(
      intlFor("en"),
      "web_search",
      new Date("2026-12-08T01:00:00Z"),
      now,
    );
    expect(message).toContain("web searches");
    expect(message).toContain("Tuesday, December 8");
  });

  it("says the day in Arabic, in the interface's digits", () => {
    const message = limitMessage(intlFor("ar"), "general", new Date("2026-12-10T09:05:00Z"), now);
    expect(message).toContain("الخميس");
    expect(message).not.toMatch(/[0-9]/);
  });
});
