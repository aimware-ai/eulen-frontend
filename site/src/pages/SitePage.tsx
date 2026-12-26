import { useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { appLink } from "../app-links";
import { Closing } from "../components/home/Closing";
import { SiteFooter } from "../components/site-footer/SiteFooter";
import { homePath, otherLanguagePath } from "../components/site-header/language";
import { SiteHeader } from "../components/site-header/SiteHeader";
import { localeOfPath, type SiteLocale } from "../locales";
import { CLOSING_WORDS } from "./closing-words";
import { footerWords } from "./footer-words";
import { headerWords } from "./header-words";

/** The language of the page being read, by its address. */
export function useSiteLocale(): SiteLocale {
  return localeOfPath(useLocation().pathname);
}

/** Every page but Home: the header, the page, and the footer. */
export function SitePage({
  otherLanguage,
  children,
}: {
  /** Where the language links lead, for a page with no counterpart; otherwise this page in it. */
  otherLanguage?: string;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const locale = localeOfPath(pathname);
  const language = otherLanguage ?? otherLanguagePath(pathname, locale);
  return (
    <>
      <SiteHeader
        locale={locale}
        words={headerWords(locale)}
        home={homePath(locale)}
        otherLanguage={language}
        main="main"
      />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter {...footerWords(locale, language)} />
    </>
  );
}

/** The closing invitation, on its own ground. */
export function SiteClosing({ locale, className }: { locale: SiteLocale; className?: string }) {
  return (
    <div className={className === undefined ? "home-morning" : `home-morning ${className}`}>
      <Closing
        words={CLOSING_WORDS[locale]}
        links={{ signUp: appLink("/sign-up", locale), signIn: appLink("/sign-in", locale) }}
      />
    </div>
  );
}
