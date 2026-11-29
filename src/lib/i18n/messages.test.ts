import { createIntl } from "react-intl";
import { describe, expect, it } from "vitest";
import { LOCALES, isolate } from "./locales";
import { MESSAGES } from "./messages";

const FIRST_STRONG_ISOLATE = String.fromCodePoint(0x2068);
const POP_DIRECTIONAL_ISOLATE = String.fromCodePoint(0x2069);

describe("message catalogs", () => {
  it("have the same keys in English and Arabic, and no empty message", () => {
    expect(Object.keys(MESSAGES.ar).toSorted()).toEqual(Object.keys(MESSAGES.en).toSorted());
    for (const catalog of Object.values(MESSAGES)) {
      for (const message of Object.values(catalog)) expect(message.trim()).not.toBe("");
    }
  });

  it("format every message in both locales with its placeholders filled", () => {
    for (const locale of ["en", "ar"] as const) {
      const intl = createIntl({ locale: LOCALES[locale].intlLocale, messages: MESSAGES[locale] });
      for (const id of Object.keys(MESSAGES[locale])) {
        const text = intl.formatMessage({ id }, { fileName: "Lecture 7.pdf" });
        expect(text).not.toContain("{");
      }
    }
  });

  it("format Arabic numbers with Arabic-Indic digits and English numbers with Western digits", () => {
    const ar = createIntl({ locale: LOCALES.ar.intlLocale, messages: MESSAGES.ar });
    const en = createIntl({ locale: LOCALES.en.intlLocale, messages: MESSAGES.en });
    expect(ar.formatNumber(2026)).toBe("٢٬٠٢٦");
    expect(en.formatNumber(2026)).toBe("2,026");
  });

  it("isolates interpolated values so they keep their own direction", () => {
    expect(isolate("Lecture 7.pdf")).toBe(
      `${FIRST_STRONG_ISOLATE}Lecture 7.pdf${POP_DIRECTIONAL_ISOLATE}`,
    );
  });
});
