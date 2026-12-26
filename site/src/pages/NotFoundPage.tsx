import { NotFound } from "../components/not-found/NotFound";
import { homePath } from "../components/site-header/language";
import { NOT_FOUND_WORDS } from "./not-found-words";
import { SitePage, useSiteLocale } from "./SitePage";

/**
 * What an address with no page shows (docs/design/45-site-not-found.md). It has no counterpart in the
 * other language, so the language links lead to that language's Home.
 */
export function NotFoundPage() {
  const locale = useSiteLocale();
  return (
    <SitePage otherLanguage={homePath(locale === "en" ? "ar" : "en")}>
      <NotFound words={NOT_FOUND_WORDS[locale]} />
    </SitePage>
  );
}
