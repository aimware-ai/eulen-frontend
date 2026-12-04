import { afterEach, describe, expect, it, vi } from "vitest";
import html from "../index.html?raw";
import { browserLocale } from "./lib/i18n/preference";

/**
 * The boot script in `index.html` runs before any bundle, so it repeats the choices of
 * `lib/i18n/preference.ts` and `lib/appearance/appearance.ts` in plain script. These tests run the real
 * script from the file and hold it to the same answers.
 */
const source = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? "";

/** What the build writes into the script (vite.config.ts, `firstPaintFonts`). */
const BUILT_FONTS = {
  en: "/assets/inter-latin-400-normal-Bx1.woff2",
  ar: "/assets/rubik-arabic-400-normal-Cy2.woff2",
};

/** The script as a build or the development server serves it. */
function served(fonts: Record<string, string>): string {
  return source.replace("__EULEN_FIRST_PAINT_FONTS__", JSON.stringify(fonts));
}

const script = served(BUILT_FONTS);

function preloads() {
  return [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="preload"]')];
}

function boot(stored: Record<string, string>, languages: string[], code = script) {
  const root = document.documentElement;
  for (const link of preloads()) link.remove();
  root.removeAttribute("data-appearance");
  root.removeAttribute("data-contrast");
  window.localStorage.clear();
  for (const [key, value] of Object.entries(stored)) window.localStorage.setItem(key, value);
  vi.spyOn(navigator, "languages", "get").mockReturnValue(languages);
  // oxlint-disable-next-line typescript/no-implied-eval -- runs the page's own inline script, as the browser does.
  new Function(code)();
  return {
    lang: root.lang,
    dir: root.dir,
    appearance: root.getAttribute("data-appearance"),
    contrast: root.getAttribute("data-contrast"),
    preloads: preloads().map((link) => ({
      href: link.getAttribute("href"),
      as: link.getAttribute("as"),
      type: link.getAttribute("type"),
      crossOrigin: link.getAttribute("crossorigin"),
    })),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("the boot script", () => {
  it("is in the page, with the slot the build fills", () => {
    expect(source).toContain("eulen.locale");
    expect(source).toContain("__EULEN_FIRST_PAINT_FONTS__");
  });

  it("preloads only the chosen language's Regular font, as the stylesheet will request it", () => {
    expect(boot({ "eulen.locale": "en" }, ["ar"]).preloads).toEqual([
      { href: BUILT_FONTS.en, as: "font", type: "font/woff2", crossOrigin: "anonymous" },
    ]);
    expect(boot({}, ["ar-SA"]).preloads).toEqual([
      { href: BUILT_FONTS.ar, as: "font", type: "font/woff2", crossOrigin: "anonymous" },
    ]);
  });

  it("preloads nothing where the development server wrote no addresses", () => {
    expect(boot({}, ["en"], served({})).preloads).toEqual([]);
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
