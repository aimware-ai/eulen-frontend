import { createIntl } from "react-intl";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../../lib/i18n/locales";
import { MESSAGES as APP_MESSAGES } from "../../lib/i18n/messages";
import { BILLING_MESSAGES } from "../billing/messages";
import { KEY_MESSAGES } from "./key-messages";
import { INSTITUTION_MESSAGES } from "./messages";

/**
 * The institution page's and the key's words as their screens see them: the app's, the plans pages'
 * (the key's refusals), and their own merged over them.
 */
const CATALOGS = {
  institution: {
    en: { ...APP_MESSAGES.en, ...INSTITUTION_MESSAGES.en },
    ar: { ...APP_MESSAGES.ar, ...INSTITUTION_MESSAGES.ar },
    own: INSTITUTION_MESSAGES,
  },
  key: {
    en: { ...APP_MESSAGES.en, ...BILLING_MESSAGES.en, ...KEY_MESSAGES.en },
    ar: { ...APP_MESSAGES.ar, ...BILLING_MESSAGES.ar, ...KEY_MESSAGES.ar },
    own: KEY_MESSAGES,
  },
} as const;

const ARGUMENT = /\{\s*(\w+)\s*(?:\}|,\s*(number|date|time|plural|selectordinal|select)\b)/g;
const NUMERIC = new Set(["number", "plural", "selectordinal"]);

function argumentsOf(message: string): Map<string, string | undefined> {
  return new Map([...message.matchAll(ARGUMENT)].map((match) => [match[1] ?? "", match[2]]));
}

function placeholders(message: string): string[] {
  return [...argumentsOf(message).keys()].toSorted((a, b) => a.localeCompare(b));
}

describe.each(Object.entries(CATALOGS))("the %s words", (_name, catalog) => {
  it("have the same keys in English and Arabic, and no empty message", () => {
    expect(Object.keys(catalog.own.ar).toSorted()).toEqual(Object.keys(catalog.own.en).toSorted());
    for (const locale of ["en", "ar"] as const) {
      for (const message of Object.values(catalog.own[locale])) expect(message.trim()).not.toBe("");
    }
  });

  it("never reuse an id the app or the plans pages already use", () => {
    const shared = new Set([...Object.keys(APP_MESSAGES.en), ...Object.keys(BILLING_MESSAGES.en)]);
    for (const id of Object.keys(catalog.own.en)) expect(shared.has(id)).toBe(false);
  });

  it("format every message in both locales without leaving a placeholder", () => {
    for (const locale of ["en", "ar"] as const) {
      const intl = createIntl({
        locale: LOCALES[locale].intlLocale,
        messages: catalog[locale],
        onError: (error) => {
          throw error;
        },
      });
      for (const [id, message] of Object.entries(catalog.own[locale])) {
        const values = Object.fromEntries(
          [...argumentsOf(message)].map(([name, kind]) => [
            name,
            kind && NUMERIC.has(kind) ? 3 : "value",
          ]),
        );
        const formatted = intl.formatMessage({ id }, values);
        expect(formatted).not.toContain("{");
      }
    }
  });

  it("use the same placeholders in English and Arabic", () => {
    const arabic = new Map(Object.entries(catalog.own.ar));
    for (const [id, message] of Object.entries(catalog.own.en)) {
      expect({ id, placeholders: placeholders(arabic.get(id) ?? "") }).toEqual({
        id,
        placeholders: placeholders(message),
      });
    }
  });
});

describe("the seat counts in Arabic", () => {
  it("take every plural form, in Arabic-Indic digits", () => {
    const intl = createIntl({ locale: LOCALES.ar.intlLocale, messages: CATALOGS.institution.ar });
    const count = (n: number) =>
      intl.formatMessage({ id: "institution.seats.count" }, { count: n });
    expect(count(1)).toBe("مقعد واحد");
    expect(count(2)).toBe("مقعدان");
    expect(count(3)).toBe("٣ مقاعد");
    expect(count(11)).toBe("١١ مقعدًا");
    expect(count(100)).toBe("١٠٠ مقعد");
  });
});
