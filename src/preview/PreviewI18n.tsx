import type { ReactNode } from "react";
import { I18nProvider } from "../lib/i18n/I18nProvider";
import type { Locale } from "../lib/i18n/locales";
import { MESSAGES } from "./messages";

/** The playground's language: the app's words and the playground's own (`messages.ts`). */
export function PreviewI18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return (
    <I18nProvider locale={locale} messages={MESSAGES[locale]}>
      {children}
    </I18nProvider>
  );
}
