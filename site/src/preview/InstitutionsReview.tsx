import { useParams } from "@tanstack/react-router";
import { Institutions } from "../components/institutions/Institutions";
import { SiteFooter } from "../components/site-footer/SiteFooter";
import { SiteHeader } from "../components/site-header/SiteHeader";
import { localeOf, type SiteLocale } from "../locales";
import { footerWords } from "./footer-words";
import { headerWords } from "./header-words";
import { INSTITUTIONS_WORDS } from "./institutions-words";
import { MOMENTS_WORDS } from "./moments-words";
import "./review.css";

/*
 * The review of Institutions (development server only; routes/{-$locale}/preview_.institutions.tsx;
 * docs/design/47-site-institutions.md), drawn as it will be: the full header and footer around it. Home
 * is the review page until Home has its own.
 */

const HOME: Record<SiteLocale, string> = { en: "/preview", ar: "/ar/preview" };
const HERE: Record<SiteLocale, string> = {
  en: "/preview/institutions",
  ar: "/ar/preview/institutions",
};

export function InstitutionsReview() {
  const params = useParams({ strict: false });
  const locale = localeOf(params.locale) ?? "en";
  const other: SiteLocale = locale === "en" ? "ar" : "en";
  return (
    <div className="review">
      <SiteHeader
        locale={locale}
        words={headerWords(locale, HOME[locale], MOMENTS_WORDS[locale])}
        home={HOME[locale]}
        main="main"
      />
      <main id="main" tabIndex={-1}>
        <Institutions
          locale={locale}
          words={INSTITUTIONS_WORDS[locale]}
          links={{ compare: "/pricing#compare", privacy: "/privacy-and-security" }}
        />
      </main>
      <SiteFooter {...footerWords(locale, HERE[other])} />
    </div>
  );
}
