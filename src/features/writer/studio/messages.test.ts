import { createIntl } from "react-intl";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../../../lib/i18n/locales";
import { STUDIO_MESSAGES } from "./messages";

const ARGUMENT = /\{\s*(\w+)\s*(?:\}|,\s*(number|plural)\b)/g;

function argumentsOf(message: string): Map<string, string | undefined> {
  return new Map([...message.matchAll(ARGUMENT)].map((match) => [match[1] ?? "", match[2]]));
}

describe("the document workspace's message catalogs", () => {
  it("have the same keys in English and Arabic, and no empty message", () => {
    expect(Object.keys(STUDIO_MESSAGES.ar).toSorted()).toEqual(
      Object.keys(STUDIO_MESSAGES.en).toSorted(),
    );
    for (const catalog of Object.values(STUDIO_MESSAGES)) {
      for (const message of Object.values(catalog)) expect(message.trim()).not.toBe("");
    }
  });

  it("format every message in both locales, with the same placeholders", () => {
    for (const locale of ["en", "ar"] as const) {
      const intl = createIntl({
        locale: LOCALES[locale].intlLocale,
        messages: STUDIO_MESSAGES[locale],
        onError: (error) => {
          throw error;
        },
      });
      for (const [id, message] of Object.entries(STUDIO_MESSAGES[locale])) {
        const values = Object.fromEntries(
          [...argumentsOf(message)].map(([name, kind]) => [name, kind ? 3 : "value"]),
        );
        expect(intl.formatMessage({ id }, values)).not.toContain("{");
      }
    }
    const arabic = new Map(Object.entries(STUDIO_MESSAGES.ar));
    for (const [id, message] of Object.entries(STUDIO_MESSAGES.en)) {
      expect({ id, names: [...argumentsOf(arabic.get(id) ?? "").keys()].toSorted() }).toEqual({
        id,
        names: [...argumentsOf(message).keys()].toSorted(),
      });
    }
  });

  it("counts words in each of Arabic's six plural forms, in Arabic-Indic digits", () => {
    const ar = createIntl({ locale: LOCALES.ar.intlLocale, messages: STUDIO_MESSAGES.ar });
    const words = (count: number) => ar.formatMessage({ id: "studio.words" }, { count });
    expect(words(0)).toBe("لا كلمات");
    expect(words(1)).toBe("كلمة واحدة");
    expect(words(2)).toBe("كلمتان");
    expect(words(3)).toBe("٣ كلمات");
    expect(words(11)).toBe("١١ كلمة");
    expect(words(100)).toBe("١٠٠ كلمة");
    const en = createIntl({ locale: LOCALES.en.intlLocale, messages: STUDIO_MESSAGES.en });
    expect(en.formatMessage({ id: "studio.words" }, { count: 1 })).toBe("1 word");
    expect(en.formatMessage({ id: "studio.words" }, { count: 1204 })).toBe("1,204 words");
  });
});
