import { useParams } from "@tanstack/react-router";
import { LOCALES } from "../../../src/lib/i18n/locales";
import { LegalText, type LegalWords } from "../components/legal/LegalText";
import { SiteFooter } from "../components/site-footer/SiteFooter";
import { SiteHeader } from "../components/site-header/SiteHeader";
import { localeOf, type SiteLocale } from "../locales";
import { footerWords } from "./footer-words";
import { headerWords } from "./header-words";
import { LEGAL_VERSION } from "./legal-common";
import { MOMENTS_WORDS } from "./moments-words";
import { PRIVACY_POLICY_WORDS } from "./privacy-policy-words";
import { TERMS_WORDS } from "./terms-words";
import "./review.css";

/*
 * The review of the legal texts (development server only; docs/design/54-site-legal-texts.md), drawn as
 * they will be: the full header and footer around the text, and nothing that sells.
 */

const HOME: Record<SiteLocale, string> = { en: "/preview", ar: "/ar/preview" };

interface LegalReviewProps {
  words: Record<SiteLocale, LegalWords>;
  /** The page's review address, without its language. */
  path: string;
}

function LegalReview({ words, path }: LegalReviewProps) {
  const params = useParams({ strict: false });
  const locale = localeOf(params.locale) ?? "en";
  const { intlLocale } = LOCALES[locale];
  const digits = new Intl.NumberFormat(intlLocale);
  // Read in UTC, so that it is the same day wherever the page is built or read.
  const version = new Intl.DateTimeFormat(intlLocale, { dateStyle: "long", timeZone: "UTC" });
  return (
    <div className="review">
      <SiteHeader
        locale={locale}
        words={headerWords(locale, HOME[locale], MOMENTS_WORDS[locale])}
        home={HOME[locale]}
        main="main"
      />
      <main id="main" tabIndex={-1}>
        <LegalText
          words={words[locale]}
          version={version.format(LEGAL_VERSION)}
          number={(value) => digits.format(value)}
        />
      </main>
      <SiteFooter {...footerWords(locale, locale === "en" ? `/ar${path}` : path)} />
    </div>
  );
}

export const PrivacyPolicyReview = () => (
  <LegalReview words={PRIVACY_POLICY_WORDS} path="/preview/privacy" />
);

export const TermsReview = () => <LegalReview words={TERMS_WORDS} path="/preview/terms" />;
