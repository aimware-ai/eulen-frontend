import { DirectionProvider } from "@base-ui/react/direction-provider";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { LOCALES, type Locale } from "./locales";
import { MESSAGES } from "./messages";

interface I18nProviderProps {
  locale: Locale;
  /** The catalog to use, if not the app's: the design playground adds its own words to the app's. */
  messages?: Readonly<Record<string, string>>;
  children: ReactNode;
}

/** Messages, locale-aware formatting and the reading direction Base UI uses (§5.1). */
export function I18nProvider({ locale, messages, children }: I18nProviderProps) {
  const { intlLocale, dir } = LOCALES[locale];
  return (
    <IntlProvider locale={intlLocale} messages={messages ?? MESSAGES[locale]} defaultLocale="en">
      <DirectionProvider direction={dir}>{children}</DirectionProvider>
    </IntlProvider>
  );
}
