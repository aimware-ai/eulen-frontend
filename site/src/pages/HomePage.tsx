import { useLocation } from "@tanstack/react-router";
import { homePath, otherLanguagePath } from "../components/site-header/language";
import { StillUp } from "../components/still-up/StillUp";
import { localeOfPath, localePath } from "../locales";
import { footerWords } from "./footer-words";

/** Home, "Still up?" (docs/design/51-site-home-still-up.md), with its own header and footer. */
export function HomePage() {
  const { pathname } = useLocation();
  const locale = localeOfPath(pathname);
  const language = otherLanguagePath(pathname, locale);
  return (
    <StillUp
      locale={locale}
      links={{
        home: homePath(locale),
        language,
        institutions: localePath(locale, "/institutions"),
        pricing: localePath(locale, "/pricing"),
      }}
      foot={footerWords(locale, language)}
    />
  );
}
