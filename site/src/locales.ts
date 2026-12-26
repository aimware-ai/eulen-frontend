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

/** The locale an address belongs to, whether or not it has a page. */
export function localeOfPath(pathname: string): SiteLocale {
  return localeOf(pathname.split("/")[1] || undefined) ?? "en";
}

/** A page's address in a language: English at the root, Arabic under `/ar`. */
export function localePath(locale: SiteLocale, path: string): string {
  if (locale === "en") return path;
  return path === "/" ? `/${SITE_LOCALES.ar.prefix}` : `/${SITE_LOCALES.ar.prefix}${path}`;
}

/** Every page, by its English address. */
export const PAGES = [
  "/",
  "/product",
  "/pricing",
  "/institutions",
  "/about",
  "/privacy-and-security",
  "/privacy",
  "/terms",
] as const;
export type SitePath = (typeof PAGES)[number];

/** What an address with no page shows, pre-rendered as a file the server answers a 404 with. */
export const NOT_FOUND_PATH = "/404";
