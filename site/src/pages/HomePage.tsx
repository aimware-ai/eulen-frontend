import { useMemo } from "react";
import { useLocation } from "@tanstack/react-router";
import { homePath, otherLanguagePath } from "../components/site-header/language";
import { StillUp } from "../components/still-up/StillUp";
import { useWords } from "../components/still-up/words-of";
import { localeOfPath, localePath } from "../locales";
import { footerWords } from "./footer-words";

/** Home, "Still up?" (docs/design/51-site-home-still-up.md), with its own header. */
export function HomePage() {
  const { pathname } = useLocation();
  const locale = localeOfPath(pathname);
  const language = otherLanguagePath(pathname, locale);
  // The footer's code comes later than the page, so it is drawn again only if its words change (later.tsx).
  const foot = useMemo(() => footerWords(locale, language), [locale, language]);
  return (
    <StillUp
      locale={locale}
      words={useWords(locale)}
      links={{
        home: homePath(locale),
        language,
        product: localePath(locale, "/product"),
        institutions: localePath(locale, "/institutions"),
        pricing: localePath(locale, "/pricing"),
      }}
      foot={foot}
    />
  );
}
