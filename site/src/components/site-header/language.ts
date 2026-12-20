import { SITE_LOCALES, type SiteLocale } from "../../locales";

const PREFIX = `/${SITE_LOCALES.ar.prefix}`;

/**
 * The same page in the other language (docs/design/38-site-structure.md §3): English lives at the root
 * and Arabic under `/ar`, so the address only gains or loses that segment. `pathname` is the page's own,
 * in `from`'s language.
 */
export function otherLanguagePath(pathname: string, from: SiteLocale): string {
  if (from === "en") return pathname === "/" ? PREFIX : `${PREFIX}${pathname}`;
  if (pathname === PREFIX || pathname === `${PREFIX}/`) return "/";
  if (!pathname.startsWith(`${PREFIX}/`)) {
    throw new RangeError(`${pathname} is not an Arabic page's address`);
  }
  return pathname.slice(PREFIX.length);
}

/** Each language's front page. */
export function homePath(locale: SiteLocale): string {
  return locale === "ar" ? PREFIX : "/";
}
