import { useParams } from "@tanstack/react-router";
import { appLink, planSignUp } from "../app-links";
import { Closing } from "../components/home/Sections";
import { Pricing } from "../components/pricing/Pricing";
import { SiteFooter } from "../components/site-footer/SiteFooter";
import { SiteHeader } from "../components/site-header/SiteHeader";
import { localeOf, type SiteLocale } from "../locales";
import { footerWords } from "./footer-words";
import { headerWords } from "./header-words";
import { HOME_WORDS } from "./home-words";
import { MOMENTS_WORDS } from "./moments-words";
import { PRICING_MESSAGES, PRICING_QUESTIONS } from "./pricing-words";
import "./review.css";

/*
 * The review of Pricing (development server only; routes/{-$locale}/preview_.pricing.tsx;
 * docs/design/48-site-pricing.md), drawn as it will be: the full header and footer around it, the
 * site's closing band at its end, and its prices read from the backend the development server points at
 * (`VITE_API_URL`). Home and Institutions are review pages until they have their own.
 */

const HOME: Record<SiteLocale, string> = { en: "/preview", ar: "/ar/preview" };
const HERE: Record<SiteLocale, string> = { en: "/preview/pricing", ar: "/ar/preview/pricing" };
const INSTITUTIONS: Record<SiteLocale, string> = {
  en: "/preview/institutions",
  ar: "/ar/preview/institutions",
};

export function PricingReview() {
  const params = useParams({ strict: false });
  const locale = localeOf(params.locale) ?? "en";
  const other: SiteLocale = locale === "en" ? "ar" : "en";
  const signUp = appLink("/sign-up", locale);
  return (
    <div className="review">
      <SiteHeader
        locale={locale}
        words={headerWords(locale, HOME[locale], MOMENTS_WORDS[locale])}
        home={HOME[locale]}
        main="main"
      />
      <main id="main" tabIndex={-1}>
        <Pricing
          locale={locale}
          messages={PRICING_MESSAGES[locale]}
          questions={PRICING_QUESTIONS[locale]}
          apiOrigin={import.meta.env.VITE_API_URL}
          links={{
            signUp,
            planSignUp: (interval) => planSignUp(locale, interval),
            activate: appLink("/sign-in", locale, "/activate"),
            institutions: INSTITUTIONS[locale],
          }}
          closing={
            <div className="home-morning">
              <Closing
                words={HOME_WORDS[locale].closing}
                links={{ signUp, signIn: appLink("/sign-in", locale) }}
              />
            </div>
          }
        />
      </main>
      <SiteFooter {...footerWords(locale, HERE[other])} />
    </div>
  );
}
