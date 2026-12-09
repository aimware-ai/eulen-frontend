import { type ReactNode, useMemo } from "react";
import { IntlProvider, useIntl } from "react-intl";
import { useLocale } from "../../lib/i18n/preference";
import { TASKS_MESSAGES } from "./messages";

/**
 * The tasks' language: the app's words, as the provider above has them, and the tasks' own
 * (`messages.ts`), merged here at run time, so the tasks' words load with their pages only.
 */
export function TasksI18n({ children }: { children: ReactNode }) {
  const intl = useIntl();
  const locale = useLocale();
  const messages = useMemo(
    () => ({ ...intl.messages, ...TASKS_MESSAGES[locale] }),
    [intl.messages, locale],
  );
  return (
    <IntlProvider locale={intl.locale} messages={messages} defaultLocale={intl.defaultLocale}>
      {children}
    </IntlProvider>
  );
}
