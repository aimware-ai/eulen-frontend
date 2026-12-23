import { Outlet } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Button } from "../../components/button";
import type { Locale } from "../../lib/i18n/locales";
import { setDeviceLocale, useLocale } from "../../lib/i18n/preference";
import { HomeLink, SkipLink, useT } from "./FrameParts";

const OTHER: Record<Locale, Locale> = { en: "ar", ar: "en" };

/**
 * Before sign-in, the one language control: the other language, named in itself, so a student who
 * cannot read the current one still finds it. It changes this device's language, or the account's where
 * one is signed in (`onLanguageChange`).
 */
function LanguageSwitch({ onLanguageChange }: { onLanguageChange: (language: Locale) => void }) {
  const t = useT();
  const locale = useLocale();
  const other = OTHER[locale];
  return (
    <Button variant="ghost" size="sm" onClick={() => onLanguageChange(other)}>
      <span lang={other}>{t(other === "ar" ? "app.language.ar" : "app.language.en")}</span>
    </Button>
  );
}

/**
 * The frame's parts around one centered column: the mark and the language switch above it. Also used,
 * signed in, for an account that cannot open the workspace yet (`AccountGate.tsx`, `SetupGate.tsx`).
 */
export function PublicLayout({
  onLanguageChange = setDeviceLocale,
  children,
}: {
  onLanguageChange?: (language: Locale) => void;
  children: ReactNode;
}) {
  return (
    <div className="eulen-frame">
      <SkipLink />
      <header className="eulen-frame-bar">
        <HomeLink wordmark />
        <LanguageSwitch onLanguageChange={onLanguageChange} />
      </header>
      <main className="eulen-frame-main" id="main" tabIndex={-1} data-kind="public">
        {children}
      </main>
    </div>
  );
}

/** The frame around the sign-in steps: the mark and the language switch above one centered column. */
export function PublicFrame() {
  return (
    <PublicLayout>
      <Outlet />
    </PublicLayout>
  );
}
