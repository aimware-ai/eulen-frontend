import { type ReactNode, useMemo } from "react";
import { IntlProvider, useIntl } from "react-intl";
import { useLocale } from "../../lib/i18n/preference";
import { HISTORY_MESSAGES } from "./messages";

/**
 * The words of finding a conversation: the app's, as the provider above has them, and these pages' own
 * (`messages.ts`), merged here at run time. These words load with their pages, not with the first
 * page; the app's catalog is not imported again here (see `messages.ts`).
 */
export function HistoryI18n({ children }: { children: ReactNode }) {
  const intl = useIntl();
  const locale = useLocale();
  const messages = useMemo(
    () => ({ ...intl.messages, ...HISTORY_MESSAGES[locale] }),
    [intl.messages, locale],
  );
  return (
    <IntlProvider locale={intl.locale} messages={messages} defaultLocale={intl.defaultLocale}>
      {children}
    </IntlProvider>
  );
}
