/**
 * The two interface locales (FRONTEND_TECH_STACK.md §5.4). The Arabic locale sets its numbering system
 * and calendar explicitly, so output never depends on which CLDR data a browser ships: Arabic-Indic
 * digits and the Gregorian calendar (founder decisions, 2026-11-21).
 */
export const LOCALES = {
  en: { lang: "en", intlLocale: "en-u-ca-gregory-nu-latn", dir: "ltr" },
  ar: { lang: "ar", intlLocale: "ar-u-ca-gregory-nu-arab", dir: "rtl" },
} as const;

export type Locale = keyof typeof LOCALES;

/**
 * Loads the browser's locale data for `locale`'s number and date formatting, by asking for it the way
 * the message formatter does when it starts (react-intl's `createIntl` checks both). The first use of the
 * Intl APIs on a page loads that data, a long uninterruptible moment on a slow device; called in a task
 * of its own before the first render, it keeps that moment out of the render's task
 * (FRONTEND_TECH_STACK.md §8.1 B, Total Blocking Time). It changes nothing the formatter then does.
 */
export function loadLocaleData(locale: Locale): void {
  const { intlLocale } = LOCALES[locale];
  Intl.NumberFormat.supportedLocalesOf(intlLocale);
  Intl.DateTimeFormat.supportedLocalesOf(intlLocale);
}
