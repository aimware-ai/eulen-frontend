import { type ReactNode, useMemo } from "react";
import { IntlProvider, useIntl } from "react-intl";
import { useLocale } from "../../lib/i18n/preference";
import { DASHBOARD_MESSAGES } from "./messages";

/**
 * The Dashboard's language: the app's words, as the provider above has them, and the Dashboard's own
 * with the allowance's (`messages.ts`), merged here at run time, so they load with this page only.
 */
export function DashboardI18n({ children }: { children: ReactNode }) {
  const intl = useIntl();
  const locale = useLocale();
  const messages = useMemo(
    () => ({ ...intl.messages, ...DASHBOARD_MESSAGES[locale] }),
    [intl.messages, locale],
  );
  return (
    <IntlProvider locale={intl.locale} messages={messages} defaultLocale={intl.defaultLocale}>
      {children}
    </IntlProvider>
  );
}
