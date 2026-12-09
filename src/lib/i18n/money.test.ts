import { createIntl, createIntlCache } from "react-intl";
import { describe, expect, it } from "vitest";
import { LOCALES } from "./locales";
import { formatMoney } from "./money";

const cache = createIntlCache();
const intlFor = (locale: "en" | "ar") =>
  createIntl({ locale: LOCALES[locale].intlLocale, messages: {} }, cache);

/** U+200E LEFT-TO-RIGHT MARK, built from its code point so the test shows what it checks. */
const LRM = String.fromCodePoint(0x200e);

describe("formatMoney", () => {
  it("is CLDR's form in English, unchanged", () => {
    expect(formatMoney(intlFor("en"), "19.00", "usd")).toBe("$19.00");
  });

  it("ends an Arabic price with a left-to-right mark, so its symbol stays with its letters", () => {
    const price = formatMoney(intlFor("ar"), "19.00", "USD");
    // The number in Arabic-Indic digits, then the Latin symbol, then the mark: one mark, at the end.
    expect(price).toContain("١٩٫٠٠");
    expect(price.endsWith(`US$${LRM}`)).toBe(true);
    expect(price.split(LRM)).toHaveLength(2);
  });
});
