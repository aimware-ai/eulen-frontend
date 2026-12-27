import { LOCALES } from "../../../src/lib/i18n/locales";
import { LegalText, type LegalWords } from "../components/legal/LegalText";
import type { SiteLocale } from "../locales";
import { LEGAL_VERSION } from "./legal-common";
import { longDate } from "./long-date";
import { PRIVACY_POLICY_WORDS } from "./privacy-policy-words";
import { SitePage, useSiteLocale } from "./SitePage";
import { TERMS_WORDS } from "./terms-words";

/* The legal texts (docs/design/54-site-legal-texts.md): the text, and nothing that sells. */

function LegalPage({ words }: { words: Record<SiteLocale, LegalWords> }) {
  const locale = useSiteLocale();
  const digits = new Intl.NumberFormat(LOCALES[locale].intlLocale);
  return (
    <SitePage>
      <LegalText
        words={words[locale]}
        version={longDate(locale, LEGAL_VERSION)}
        number={(value) => digits.format(value)}
      />
    </SitePage>
  );
}

export const PrivacyPolicyPage = () => <LegalPage words={PRIVACY_POLICY_WORDS} />;

export const TermsPage = () => <LegalPage words={TERMS_WORDS} />;
