import { createIntl } from "react-intl";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../../lib/i18n/locales";
import { MESSAGES as APP_MESSAGES } from "../../lib/i18n/messages";
import { DASHBOARD_MESSAGES } from "./messages";

/** The Dashboard's words as its page sees them: the app's, with its own and the allowance's over them. */
const MESSAGES = {
  en: { ...APP_MESSAGES.en, ...DASHBOARD_MESSAGES.en },
  ar: { ...APP_MESSAGES.ar, ...DASHBOARD_MESSAGES.ar },
};

/**
 * A message's arguments: plain `{name}` and typed `{count, number}` or `{max, plural, …}`, wherever they
 * sit (a plural's branches can hold more). A branch's own text, `{# characters}`, is not an argument.
 */
const ARGUMENT = /\{\s*(\w+)\s*(?:\}|,\s*(number|date|time|plural|selectordinal|select)\b)/g;
const NUMERIC = new Set(["number", "plural", "selectordinal"]);

function argumentsOf(message: string): Map<string, string | undefined> {
  return new Map([...message.matchAll(ARGUMENT)].map((match) => [match[1] ?? "", match[2]]));
}

/** The named placeholders in a message, each once, in a stable order. */
function placeholders(message: string): string[] {
  return [...argumentsOf(message).keys()].toSorted((a, b) => a.localeCompare(b));
}

describe("the Dashboard's message catalogs", () => {
  it("have the same keys in English and Arabic, and no empty message", () => {
    expect(Object.keys(MESSAGES.ar).toSorted()).toEqual(Object.keys(MESSAGES.en).toSorted());
    for (const catalog of Object.values(MESSAGES)) {
      for (const message of Object.values(catalog)) expect(message.trim()).not.toBe("");
    }
  });

  it("format every message in both locales without leaving a placeholder", () => {
    for (const locale of ["en", "ar"] as const) {
      // A message that fails to format falls back to its id, which would pass unseen: fail instead.
      const intl = createIntl({
        locale: LOCALES[locale].intlLocale,
        messages: MESSAGES[locale],
        onError: (error) => {
          throw error;
        },
      });
      for (const [id, message] of Object.entries(MESSAGES[locale])) {
        // Each argument gets a value of its kind, and each tag (`<link>…</link>`) keeps its words; a
        // malformed argument would still show its brace.
        const values = Object.fromEntries([
          ...[...argumentsOf(message)].map(([name, kind]) => [
            name,
            kind && NUMERIC.has(kind) ? 3 : "value",
          ]),
          ...[...message.matchAll(/<(\w+)>/g)].map((match) => [
            match[1] ?? "",
            (chunks: string[]) => chunks.join(""),
          ]),
        ]);
        const formatted = intl.formatMessage({ id }, values);
        expect(formatted).not.toContain("{");
        expect(formatted).not.toContain("<");
      }
    }
  });

  it("use the same placeholders in English and Arabic", () => {
    const arabic = new Map(Object.entries(MESSAGES.ar));
    for (const [id, message] of Object.entries(MESSAGES.en)) {
      expect({ id, placeholders: placeholders(arabic.get(id) ?? "") }).toEqual({
        id,
        placeholders: placeholders(message),
      });
    }
  });

  it("format Arabic numbers with Arabic-Indic digits and English numbers with Western digits", () => {
    const ar = createIntl({ locale: LOCALES.ar.intlLocale, messages: MESSAGES.ar });
    const en = createIntl({ locale: LOCALES.en.intlLocale, messages: MESSAGES.en });
    expect(ar.formatNumber(2026)).toBe("٢٬٠٢٦");
    expect(en.formatNumber(2026)).toBe("2,026");
  });

  it("say a streak and a week's days in Arabic's plural forms and digits", () => {
    const ar = createIntl({ locale: LOCALES.ar.intlLocale, messages: MESSAGES.ar });
    const say = (days: number) => ar.formatMessage({ id: "dashboard.streak.days" }, { days });
    expect(say(1)).toBe("يوم واحد على التوالي");
    expect(say(2)).toBe("يومان على التوالي");
    expect(say(5)).toBe("٥ أيام على التوالي");
    expect(say(12)).toBe("١٢ يومًا على التوالي");
    expect(
      ar.formatMessage({ id: "dashboard.recap.daysStudied.value" }, { days: 5, total: 7 }),
    ).toBe("٥ من ٧");
  });
});
