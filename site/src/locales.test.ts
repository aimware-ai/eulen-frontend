import { describe, expect, it } from "vitest";
import { localeOfPath, localePath, SITE_LOCALES, localeOf } from "./locales";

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

  it("give a page its address in each language", () => {
    expect(localePath("en", "/")).toBe("/");
    expect(localePath("ar", "/")).toBe("/ar");
    expect(localePath("en", "/terms")).toBe("/terms");
    expect(localePath("ar", "/terms")).toBe("/ar/terms");
  });

  it("name the language of any address, one with no page included", () => {
    for (const path of ["/", "/terms", "/arabic", "/fr"]) expect(localeOfPath(path)).toBe("en");
    for (const path of ["/ar", "/ar/", "/ar/terms", "/ar/missing"])
      expect(localeOfPath(path)).toBe("ar");
  });
});
