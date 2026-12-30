import { describe, expect, it } from "vitest";
import { DAY_IN_FORCE, LEGAL_DAYS, LEGAL_PATHS } from "../legal-days";
import { CHANGES } from "./legal-changes";
import { legalWords } from "./legal-versions";
import { privacyWords } from "./privacy-versions";

const LOCALES = ["en", "ar"] as const;
const DOCUMENTS = [...LEGAL_PATHS, "/privacy-and-security"] as const;

const wordsOf = (
  document: (typeof DOCUMENTS)[number],
  locale: "en" | "ar",
  day: (typeof LEGAL_DAYS)[number],
) =>
  document === "/privacy-and-security"
    ? privacyWords(locale, day)
    : legalWords(document, locale, day);

const times = (words: unknown, text: string) => JSON.stringify(words).split(text).length - 1;

describe("the versions of the legal texts", () => {
  it("are listed oldest first, and one of them is in force", () => {
    expect([...LEGAL_DAYS].toSorted()).toEqual(LEGAL_DAYS);
    expect(LEGAL_DAYS).toContain(DAY_IN_FORCE);
  });

  describe.each(["2027-02-08"] as const)("the version of %s", (day) => {
    const before = LEGAL_DAYS[LEGAL_DAYS.indexOf(day) - 1] ?? day;

    it.each(DOCUMENTS.flatMap((document) => LOCALES.map((locale) => [document, locale] as const)))(
      "changes one place for each change it states, in %s (%s)",
      (document, locale) => {
        const changes = CHANGES[day][document][locale];
        expect(changes.length).toBe(CHANGES[day][document].en.length);
        for (const { from, to } of changes) {
          expect(times(wordsOf(document, locale, before), from)).toBe(1);
          expect(times(wordsOf(document, locale, day), from)).toBe(0);
          expect(times(wordsOf(document, locale, day), to)).toBe(1);
        }
      },
    );
  });

  it("change exactly the versions after the first", () => {
    expect(Object.keys(CHANGES)).toEqual(LEGAL_DAYS.slice(1));
  });

  it.each([
    ["2026-12-26", "search the web if you turn that on"],
    ["2027-02-08", "search the web unless you turn that off"],
  ] as const)("say in the version of %s when the web is searched", (day, words) => {
    expect(times(legalWords("/terms", "en", day), words)).toBe(1);
  });
});
