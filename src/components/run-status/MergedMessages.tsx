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
  // The app's catalog is plain ICU strings (`lib/i18n/messages.ts`), never pre-parsed.
  const app = intl.messages as Readonly<Record<string, string>>;
  const messages = useMemo(() => ({ ...app, ...own }), [app, own]);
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
