import { type ReactNode, useMemo } from "react";
import { IntlProvider, useIntl } from "react-intl";

/**
 * A component's own words over the app's (the Research and Council trails'): kept beside the component,
 * so they load with it, on demand, and never with the first page (FRONTEND_TECH_STACK.md §8.1 D).
 */
export function MergedMessages({
  catalog,
  children,
}: {
  catalog: { en: Readonly<Record<string, string>>; ar: Readonly<Record<string, string>> };
  children: ReactNode;
}) {
  const intl = useIntl();
  const language = intl.locale.startsWith("ar") ? "ar" : "en";
  const own = catalog[language];
  const messages = useMemo(
    () => ({
      // The app's catalog is plain ICU strings (`lib/i18n/messages.ts`), never pre-parsed.
      ...Object.fromEntries(
        Object.entries(intl.messages).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      ),
      ...own,
    }),
    [intl.messages, own],
  );
  return (
    <IntlProvider
      locale={intl.locale}
      messages={messages}
      defaultLocale={intl.defaultLocale}
      {...(intl.timeZone === undefined ? {} : { timeZone: intl.timeZone })}
    >
      {children}
    </IntlProvider>
  );
}
