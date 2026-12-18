/**
 * The site's two languages and where each lives (FRONTEND_TECH_STACK.md §3.2): English at the root and
 * Arabic under `/ar`, so every page has an address per language that a search engine can index and a
 * reader can share. Their `lang` and `dir` are the app's own (`src/lib/i18n/locales.ts`).
 */
export const SITE_LOCALES = {
  en: { lang: "en", dir: "ltr", prefix: undefined },
  ar: { lang: "ar", dir: "rtl", prefix: "ar" },
} as const;

export type SiteLocale = keyof typeof SITE_LOCALES;

/** The locale an address's optional first segment names, or `null` for one that names none of them. */
export function localeOf(prefix: string | undefined): SiteLocale | null {
  if (prefix === undefined) return "en";
  return prefix === SITE_LOCALES.ar.prefix ? "ar" : null;
}

/** Each locale's root address, for pre-rendering. */
export const LOCALE_PATHS = ["/", `/${SITE_LOCALES.ar.prefix}`] as const;
