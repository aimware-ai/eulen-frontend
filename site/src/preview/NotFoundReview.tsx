import { useParams } from "@tanstack/react-router";
import { localeOf, type SiteLocale } from "../locales";
import { NotFound, type NotFoundWords } from "../components/not-found/NotFound";
import { SiteFooter } from "../components/site-footer/SiteFooter";
import { SiteHeader } from "../components/site-header/SiteHeader";
import { footerWords } from "./footer-words";
import { headerWords } from "./header-words";
import { MOMENTS_WORDS } from "./moments-words";
import "./review.css";

/*
 * The review of the page an address with no page shows (development server only;
 * routes/{-$locale}/preview_.not-found.tsx; docs/design/45-site-not-found.md), drawn as it will be: the
 * full header and footer around it. Home is the review page until Home has its own.
 */

/** The Home the review draws, and this review's address, in each language. */
const HOME: Record<SiteLocale, string> = { en: "/preview", ar: "/ar/preview" };
const HERE: Record<SiteLocale, string> = { en: "/preview/not-found", ar: "/ar/preview/not-found" };

/** The page's words, working copy for the founders' review (45-site-not-found.md §2). */
const WORDS: Record<SiteLocale, NotFoundWords> = {
  en: {
    heading: "There's no page at this address.",
    home: { label: "Go to Home", href: HOME.en },
    more: [
      { label: "Product", href: "/product" },
      { label: "Pricing", href: "/pricing" },
    ],
  },
  ar: {
    heading: "لا توجد صفحة على هذا العنوان.",
    home: { label: "اذهب إلى الصفحة الرئيسية", href: HOME.ar },
    more: [
      { label: "المنتج", href: "/ar/product" },
      { label: "الأسعار", href: "/ar/pricing" },
    ],
  },
};

export function NotFoundReview() {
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
        <NotFound words={WORDS[locale]} />
      </main>
      <SiteFooter {...footerWords(locale, HERE[other])} />
    </div>
  );
}
