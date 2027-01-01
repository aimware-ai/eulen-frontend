import { afterEach, describe, expect, it, vi } from "vitest";
import html from "../index.html?raw";
import { addressLocale, browserLocale } from "./lib/i18n/preference";

/**
 * The boot script in `index.html` runs before any bundle, so it repeats the choices of
 * `lib/i18n/preference.ts` and `lib/appearance/appearance.ts` in plain script. These tests run the real
 * script from the file and hold it to the same answers.
 */
const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? "";

function boot(stored: Record<string, string>, languages: string[]) {
  const root = document.documentElement;
  root.removeAttribute("data-appearance");
  root.removeAttribute("data-contrast");
  window.localStorage.clear();
  for (const [key, value] of Object.entries(stored)) window.localStorage.setItem(key, value);
  vi.spyOn(navigator, "languages", "get").mockReturnValue(languages);
  // oxlint-disable-next-line typescript/no-implied-eval -- runs the page's own inline script, as the browser does.
  new Function(script)();
  return {
    lang: root.lang,
    dir: root.dir,
    appearance: root.getAttribute("data-appearance"),
    contrast: root.getAttribute("data-contrast"),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("the boot script", () => {
  it("is in the page", () => {
    expect(script).toContain("eulen.locale");
  });

  it.each([[["ar-EG", "en"]], [["en-GB"]], [["fr-FR", "ar"]], [["fr-FR", "de"]], [[]]])(
    "picks the same language as the app from the browser's languages %j",
    (languages) => {
      const result = boot({}, languages);
      const expected = browserLocale(languages);
      expect(result.lang).toBe(expected);
      expect(result.dir).toBe(expected === "ar" ? "rtl" : "ltr");
    },
  );

  it("prefers the language this device chose, and ignores a stored value it does not know", () => {
    expect(boot({ "eulen.locale": "ar" }, ["en"])).toMatchObject({ lang: "ar", dir: "rtl" });
    expect(boot({ "eulen.locale": "xx" }, ["ar"])).toMatchObject({ lang: "ar", dir: "rtl" });
  });

  it("takes the language an address asks for, as the app does, and keeps it as the device's choice", () => {
    // The device chose Arabic before; an address may ask otherwise. `stored` is what the device keeps.
    for (const [search, expected, stored] of [
      ["?lang=en", "en", "en"],
      ["?next=%2Fplans&lang=en", "en", "en"],
      ["?lang=fr", "ar", "ar"],
      ["?language=en", "ar", "ar"],
    ] as const) {
      window.history.replaceState(null, "", `/sign-up${search}`);
      expect(addressLocale(search) ?? "ar").toBe(expected);
      expect(boot({ "eulen.locale": "ar" }, ["ar"]).lang).toBe(expected);
      expect(window.localStorage.getItem("eulen.locale")).toBe(stored);
      // The address keeps everything but `lang`, so a later choice survives a reload.
      expect(new URLSearchParams(window.location.search).has("lang")).toBe(false);
    }
    // The iOS app names its own language on the security check.
    window.history.replaceState(null, "", "/security-check?lang=ar");
    expect(addressLocale()).toBe("ar");
    expect(boot({}, ["en"]).lang).toBe("ar");
    window.history.replaceState(null, "", "/sign-up?next=%2Fplans&lang=en#top");
    boot({}, ["en"]);
    expect(`${window.location.search}${window.location.hash}`).toBe("?next=%2Fplans#top");
    window.history.replaceState(null, "", "/");
  });

  it("reads ?lang= only on sign-in, sign-up and the security check, and leaves every other address as it is", () => {
    window.history.replaceState(null, "", "/preview/reader?file=arabic&lang=ar");
    expect(addressLocale()).toBeNull();
    expect(boot({ "eulen.locale": "en" }, ["en"]).lang).toBe("en");
    expect(window.location.search).toBe("?file=arabic&lang=ar");
    expect(window.localStorage.getItem("eulen.locale")).toBe("en");
    window.history.replaceState(null, "", "/");
  });

  it("sets the chosen appearance and contrast, and leaves them to the device otherwise", () => {
    expect(boot({ "eulen.appearance": "dark", "eulen.contrast": "more" }, ["en"])).toMatchObject({
      appearance: "dark",
      contrast: "more",
    });
    expect(boot({ "eulen.appearance": "neon" }, ["en"])).toMatchObject({
      appearance: null,
      contrast: null,
    });
  });
});
