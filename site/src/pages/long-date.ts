import { LOCALES } from "../../../src/lib/i18n/locales";
import type { SiteLocale } from "../locales";

/**
 * A day in the language's own form and digits (the app's locale configuration), read in UTC so that it is
 * the same day wherever the page is built or read.
 */
export function longDate(locale: SiteLocale, day: Date): string {
  const { intlLocale } = LOCALES[locale];
  return new Intl.DateTimeFormat(intlLocale, { dateStyle: "long", timeZone: "UTC" }).format(day);
}
