import { afterEach, describe, expect, it, vi } from "vitest";
import { LOCALES, loadLocaleData } from "./locales";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("loadLocaleData", () => {
  it.each(["en", "ar"] as const)(
    "asks for %s's number and date data under the tag the formatter uses",
    (locale) => {
      const numbers = vi.spyOn(Intl.NumberFormat, "supportedLocalesOf");
      const dates = vi.spyOn(Intl.DateTimeFormat, "supportedLocalesOf");
      loadLocaleData(locale);
      expect(numbers).toHaveBeenCalledExactlyOnceWith(LOCALES[locale].intlLocale);
      expect(dates).toHaveBeenCalledExactlyOnceWith(LOCALES[locale].intlLocale);
    },
  );
});
