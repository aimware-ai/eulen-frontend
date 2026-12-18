import { describe, expect, it } from "vitest";
import { LOCALE_PATHS, SITE_LOCALES, localeOf } from "./locales";

describe("localeOf", () => {
  it("reads no segment as English and `ar` as Arabic", () => {
    expect(localeOf(undefined)).toBe("en");
    expect(localeOf("ar")).toBe("ar");
  });

  it("reads any other segment as no locale, so the address is no page", () => {
    for (const segment of ["en", "AR", "ar-SA", "fr", ""]) expect(localeOf(segment)).toBeNull();
  });
});

describe("the locales", () => {
  it("keep the app's language and direction", () => {
    expect(SITE_LOCALES.en).toMatchObject({ lang: "en", dir: "ltr" });
    expect(SITE_LOCALES.ar).toMatchObject({ lang: "ar", dir: "rtl" });
  });

  it("pre-render each language's root", () => {
    expect(LOCALE_PATHS).toEqual(["/", "/ar"]);
  });
});
