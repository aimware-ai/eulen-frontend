import { About } from "../components/about/About";
import { ABOUT_WORDS } from "./about-words";
import { SiteClosing, SitePage, useSiteLocale } from "./SitePage";

/** About (docs/design/48-site-about.md). */
export function AboutPage() {
  const locale = useSiteLocale();
  return (
    <SitePage>
      <About words={ABOUT_WORDS[locale]} closing={<SiteClosing locale={locale} />} />
    </SitePage>
  );
}
