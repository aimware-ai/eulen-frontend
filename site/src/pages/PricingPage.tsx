import { appLink, planSignUp } from "../app-links";
import { Pricing } from "../components/pricing/Pricing";
import { localePath } from "../locales";
import { PRICING_MESSAGES, PRICING_QUESTIONS } from "./pricing-words";
import { SiteClosing, SitePage, useSiteLocale } from "./SitePage";

/** Pricing (docs/design/50-site-pricing.md), its prices read from the backend (`VITE_API_URL`). */
export function PricingPage() {
  const locale = useSiteLocale();
  return (
    <SitePage>
      <Pricing
        locale={locale}
        messages={PRICING_MESSAGES[locale]}
        questions={PRICING_QUESTIONS[locale]}
        apiOrigin={import.meta.env.VITE_API_URL}
        links={{
          signUp: appLink("/sign-up", locale),
          planSignUp: (interval) => planSignUp(locale, interval),
          activate: appLink("/sign-in", locale, "/activate"),
          institutions: localePath(locale, "/institutions"),
        }}
        closing={<SiteClosing locale={locale} />}
      />
    </SitePage>
  );
}
