import { describe, expect, it } from "vitest";
import { addressLocale } from "../../src/lib/i18n/preference";
import { validateNext } from "../../src/routes/-public";
import { APP_ORIGIN, appLink, planSignUp } from "./app-links";

describe("links into the app", () => {
  it("carry the site's language, which the app takes as the device's choice", () => {
    for (const locale of ["en", "ar"] as const) {
      const url = new URL(appLink("/sign-in", locale));
      expect(url.origin).toBe(APP_ORIGIN);
      expect(url.pathname).toBe("/sign-in");
      expect(addressLocale(url.search, url.pathname)).toBe(locale);
    }
  });

  it("carry a chosen plan's period to the app's plans, as a return path the app accepts", () => {
    const url = new URL(planSignUp("ar", "month"));
    expect(url.pathname).toBe("/sign-up");
    expect(addressLocale(url.search, url.pathname)).toBe("ar");
    const search = Object.fromEntries(url.searchParams);
    expect(validateNext(search)).toEqual({ next: "/plans?interval=month" });
  });
});
