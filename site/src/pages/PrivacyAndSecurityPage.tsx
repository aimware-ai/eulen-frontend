import { Privacy } from "../components/privacy/Privacy";
import { DAY_IN_FORCE } from "../legal-days";
import { privacyUpdated, privacyWords } from "./privacy-versions";
import { longDate } from "./long-date";
import { PRIVACY_EMAIL } from "./privacy-words";
import { SitePage, useSiteLocale } from "./SitePage";

/**
 * Privacy and security (docs/design/53-site-privacy-and-security.md). No closing band: this page sells
 * nothing (38-site-structure.md §5).
 */
export function PrivacyAndSecurityPage() {
  const locale = useSiteLocale();
  return (
    <SitePage>
      <Privacy
        words={privacyWords(locale, DAY_IN_FORCE)}
        email={PRIVACY_EMAIL}
        updated={longDate(locale, privacyUpdated(DAY_IN_FORCE))}
      />
    </SitePage>
  );
}
