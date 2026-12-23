import { useParams } from "@tanstack/react-router";
import { appLink } from "../app-links";
import { About } from "../components/about/About";
import { Closing } from "../components/home/Sections";
import { SiteFooter } from "../components/site-footer/SiteFooter";
import { SiteHeader } from "../components/site-header/SiteHeader";
import { localeOf, type SiteLocale } from "../locales";
import { ABOUT_WORDS } from "./about-words";
import { footerWords } from "./footer-words";
import { headerWords } from "./header-words";
import { HOME_WORDS } from "./home-words";
import { MOMENTS_WORDS } from "./moments-words";
import "./review.css";

/*
 * The review of About (development server only; routes/{-$locale}/preview_.about.tsx;
 * docs/design/48-site-about.md), drawn as it will be: the full header and footer around it, and the
 * site's closing band at its end. Home is the review page until Home has its own.
 */

const HOME: Record<SiteLocale, string> = { en: "/preview", ar: "/ar/preview" };
const HERE: Record<SiteLocale, string> = { en: "/preview/about", ar: "/ar/preview/about" };

export function AboutReview() {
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
        <About
          words={ABOUT_WORDS[locale]}
          closing={
            <div className="home-morning">
              <Closing
                words={HOME_WORDS[locale].closing}
                links={{ signUp: appLink("/sign-up", locale), signIn: appLink("/sign-in", locale) }}
              />
            </div>
          }
        />
      </main>
      <SiteFooter {...footerWords(locale, HERE[other])} />
    </div>
  );
}
