import type { IntlShape } from "react-intl";

/** U+200E LEFT-TO-RIGHT MARK, built from its code point so the source shows what it is. */
const LEFT_TO_RIGHT_MARK = String.fromCodePoint(0x200e);

/**
 * A price from the backend, in its currency and the interface's digits: CLDR's own currency form for
 * the interface's language, as `Intl.NumberFormat` gives it.
 *
 * **In Arabic it ends with a left-to-right mark.** CLDR's Arabic form puts the symbol after the number
 * and, for dollars, the symbol is the Latin `US$`. Its `$` is a neutral character (UAX #9), and an
 * Arabic sentence goes on after it, so between the Latin `S` and the Arabic word that follows, the `$`
 * takes the sentence's right-to-left direction and is drawn before the letters, as `$US`. The mark
 * gives it a strong left-to-right neighbour (UAX #9, rule N1), keeping it with its letters and the
 * number first, where CLDR puts it. Seen and checked in Chromium, Firefox and WebKit (2026-12-09).
 * This is the form `eulen-backend` writes in its Arabic emails (`eulen/accounts/copy.py`,
 * `price_text`), so a price reads the same in both places.
 */
export function formatMoney(intl: IntlShape, amount: string, currency: string): string {
  const price = intl.formatNumber(Number(amount), {
    style: "currency",
    currency: currency.toUpperCase(),
  });
  return intl.locale.startsWith("ar") ? `${price}${LEFT_TO_RIGHT_MARK}` : price;
}
