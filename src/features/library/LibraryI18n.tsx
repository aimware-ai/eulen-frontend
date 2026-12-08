import { type ReactNode, useMemo } from "react";
import { IntlProvider, useIntl } from "react-intl";
import { useLocale } from "../../lib/i18n/preference";
import { LIBRARY_MESSAGES } from "./messages";

/**
 * The Library's language: the app's words, as the provider above has them, and the Library's own
 * (`messages.ts`), merged here at run time. The Library's words load with its pages, not with the first
 * page; the app's catalog is not imported again here (see `messages.ts`).
 */
export function LibraryI18n({ children }: { children: ReactNode }) {
  const intl = useIntl();
  const locale = useLocale();
  const messages = useMemo(
    () => ({ ...intl.messages, ...LIBRARY_MESSAGES[locale] }),
    [intl.messages, locale],
  );
  return (
    <IntlProvider locale={intl.locale} messages={messages} defaultLocale={intl.defaultLocale}>
      {children}
    </IntlProvider>
  );
}
