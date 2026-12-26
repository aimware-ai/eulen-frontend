import { useParams } from "@tanstack/react-router";
import { LOCALES } from "../../../src/lib/i18n/locales";
import { Privacy } from "../components/privacy/Privacy";
import { SiteFooter } from "../components/site-footer/SiteFooter";
import { SiteHeader } from "../components/site-header/SiteHeader";
import { localeOf, type SiteLocale } from "../locales";
import { footerWords } from "./footer-words";
import { headerWords } from "./header-words";
import { MOMENTS_WORDS } from "./moments-words";
import { PRIVACY_EMAIL, PRIVACY_UPDATED, PRIVACY_WORDS } from "./privacy-words";
import "./review.css";

/*
 * The review of Privacy and security (development server only;
 * routes/{-$locale}/preview_.privacy-and-security.tsx; docs/design/53-site-privacy-and-security.md),
 * drawn as it will be: the full header and footer around it, and no closing band, because this page
 * sells nothing (38-site-structure.md §5). Home is the review page until Home has its own.
 */

const HOME: Record<SiteLocale, string> = { en: "/preview", ar: "/ar/preview" };
const HERE: Record<SiteLocale, string> = {
  en: "/preview/privacy-and-security",
  ar: "/ar/preview/privacy-and-security",
};

export function PrivacyReview() {
  const params = useParams({ strict: false });
  const locale = localeOf(params.locale) ?? "en";
  const other: SiteLocale = locale === "en" ? "ar" : "en";
  // The day in the language's own form and digits (the app's locale configuration), read in UTC so
  // that it is the same day wherever the page is built or read.
  const updated = new Intl.DateTimeFormat(LOCALES[locale].intlLocale, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(PRIVACY_UPDATED);
  return (
    <div className="review">
      <SiteHeader
        locale={locale}
        words={headerWords(locale, HOME[locale], MOMENTS_WORDS[locale])}
        home={HOME[locale]}
        main="main"
      />
      <main id="main" tabIndex={-1}>
        <Privacy words={PRIVACY_WORDS[locale]} email={PRIVACY_EMAIL} updated={updated} />
      </main>
      <SiteFooter {...footerWords(locale, HERE[other])} />
    </div>
  );
}
