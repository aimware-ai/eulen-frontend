import type { ReactNode } from "react";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { useLocale } from "../../lib/i18n/preference";
import { MESSAGES } from "./messages";

/**
 * The plans pages' language: the app's words and their own (`messages.ts`), as the design playground
 * adds its words to the app's. The pages' words load with the pages, not with the first page.
 */
export function BillingI18n({ children }: { children: ReactNode }) {
  const locale = useLocale();
  return (
    <I18nProvider locale={locale} messages={MESSAGES[locale]}>
      {children}
    </I18nProvider>
  );
}
