import { type ReactNode, useMemo } from "react";
import { IntlProvider, useIntl } from "react-intl";
import { useLocale } from "../../lib/i18n/preference";
import { WRITER_MESSAGES } from "./messages";

/**
 * The Writer's language: the app's words, as the provider above has them, and its own (`messages.ts`),
 * merged here at run time, inside the page's own chunk (FRONTEND_TECH_STACK.md §8.1, "Raised to 400 KB":
 * a feature's words are merged inside its screens, never in a layout route).
 */
export function WriterI18n({ children }: { children: ReactNode }) {
  const intl = useIntl();
  const locale = useLocale();
  const messages = useMemo(
    () => ({ ...intl.messages, ...WRITER_MESSAGES[locale] }),
    [intl.messages, locale],
  );
  return (
    <IntlProvider locale={intl.locale} messages={messages} defaultLocale={intl.defaultLocale}>
      {children}
    </IntlProvider>
  );
}
