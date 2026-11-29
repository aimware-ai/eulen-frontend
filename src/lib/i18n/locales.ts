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
