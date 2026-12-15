import { type ReactNode, useMemo } from "react";
import { IntlProvider, useIntl } from "react-intl";
import { useLocale } from "../../lib/i18n/preference";
import { KEY_MESSAGES } from "./key-messages";

/**
 * The activation key's language: the words above it (the app's, or the plans pages' where it sits among
 * them), with the key's own (`key-messages.ts`) merged over them at run time, so they load with sign-up
 * and `/activate` and never with the first page.
 */
export function KeyI18n({ children }: { children: ReactNode }) {
  const intl = useIntl();
  const locale = useLocale();
  const messages = useMemo(
    () => ({ ...intl.messages, ...KEY_MESSAGES[locale] }),
    [intl.messages, locale],
  );
  return (
    <IntlProvider locale={intl.locale} messages={messages} defaultLocale={intl.defaultLocale}>
      {children}
    </IntlProvider>
  );
}
