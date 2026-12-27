import { Privacy } from "../components/privacy/Privacy";
import { longDate } from "./long-date";
import { PRIVACY_EMAIL, PRIVACY_UPDATED, PRIVACY_WORDS } from "./privacy-words";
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
        words={PRIVACY_WORDS[locale]}
        email={PRIVACY_EMAIL}
        updated={longDate(locale, PRIVACY_UPDATED)}
      />
    </SitePage>
  );
}
