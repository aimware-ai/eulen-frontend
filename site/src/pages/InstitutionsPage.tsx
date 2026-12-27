import { Institutions } from "../components/institutions/Institutions";
import { INSTITUTIONS_WORDS } from "./institutions-words";
import { SitePage, useSiteLocale } from "./SitePage";

/** Institutions (docs/design/49-site-institutions.md). */
export function InstitutionsPage() {
  const locale = useSiteLocale();
  return (
    <SitePage>
      <Institutions
        locale={locale}
        words={INSTITUTIONS_WORDS[locale]}
        links={{ compare: "/pricing#compare", privacy: "/privacy-and-security" }}
      />
    </SitePage>
  );
}
