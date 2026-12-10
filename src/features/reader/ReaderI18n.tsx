import { type ReactNode, useMemo } from "react";
import { IntlProvider, useIntl } from "react-intl";

import { READER_MESSAGES } from "./messages";

/**
 * The reader's language: the app's words, as the provider above has them, and the reader's own
 * (`messages.ts`), merged at run time, so the reader's words load with the reader (as `LibraryI18n`).
 */
export function ReaderI18n({ children }: { children: ReactNode }) {
  const intl = useIntl();
  // The interface's language, from the locale the app's provider built (`ar-u-nu-arab` is Arabic).
  const locale = intl.locale.toLowerCase().startsWith("ar") ? "ar" : "en";
  const messages = useMemo(
    () => ({ ...intl.messages, ...READER_MESSAGES[locale] }),
    [intl.messages, locale],
  );
  return (
    <IntlProvider locale={intl.locale} messages={messages} defaultLocale={intl.defaultLocale}>
      {children}
    </IntlProvider>
  );
}
