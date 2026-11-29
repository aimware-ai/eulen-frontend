import { DirectionProvider } from "@base-ui/react/direction-provider";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { LOCALES, type Locale } from "./locales";
import { MESSAGES } from "./messages";

interface I18nProviderProps {
  locale: Locale;
  children: ReactNode;
}

/** Messages, locale-aware formatting and the reading direction Base UI uses (§5.1). */
export function I18nProvider({ locale, children }: I18nProviderProps) {
  const { intlLocale, dir } = LOCALES[locale];
  return (
    <IntlProvider locale={intlLocale} messages={MESSAGES[locale]} defaultLocale="en">
      <DirectionProvider direction={dir}>{children}</DirectionProvider>
    </IntlProvider>
  );
}
