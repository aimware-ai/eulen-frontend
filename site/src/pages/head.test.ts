import { describe, expect, it } from "vitest";
import { PAGES } from "../locales";
import { pageHead, versionHead } from "./head";

const LANGUAGES = ["en", "ar"] as const;

describe("pageHead", () => {
  it("gives every page in each language a title and a description of its own", () => {
    const heads = PAGES.flatMap((path) =>
      LANGUAGES.map((locale) => JSON.stringify(pageHead(path, locale).meta)),
    );
    expect(new Set(heads).size).toBe(PAGES.length * LANGUAGES.length);
  });

  it("names the page's address, and the same page in each language", () => {
    expect(pageHead("/terms", "ar").links).toEqual([
      { rel: "canonical", href: "https://eulen.ai/ar/terms" },
      { rel: "alternate", hrefLang: "en", href: "https://eulen.ai/terms" },
      { rel: "alternate", hrefLang: "ar", href: "https://eulen.ai/ar/terms" },
      { rel: "alternate", hrefLang: "x-default", href: "https://eulen.ai/terms" },
    ]);
    expect(pageHead("/", "ar").links[0]).toEqual({ rel: "canonical", href: "https://eulen.ai/ar" });
  });
});

describe("versionHead", () => {
  it("names the version, in the language's own date, and keeps search engines to the one in force", () => {
    expect(versionHead("/terms", "2027-02-08", "en")).toMatchObject({
      meta: [
        { title: "Terms (February 8, 2027) | Eulen" },
        {},
        { name: "robots", content: "noindex" },
      ],
      links: [{ rel: "canonical", href: "https://eulen.ai/terms/2027-02-08" }],
    });
    expect(versionHead("/terms", "2027-02-08", "ar").meta[0]?.title).toMatch(/٢٠٢٧/);
  });
});
