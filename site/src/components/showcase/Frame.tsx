import type { ReactNode } from "react";
import { IntlProvider, useIntl } from "react-intl";
import { I18nProvider } from "../../../../src/lib/i18n/I18nProvider";
import type { SiteLocale } from "../../locales";

/**
 * A drawing of Eulen's product on the site (docs/design/40-site-moments.md §3): the app's own components
 * in the page's language, inert and hidden from assistive technology, since the words beside it say what
 * it shows.
 */
export function ShowcaseFrame({
  locale,
  className,
  children,
}: {
  locale: SiteLocale;
  className: string;
  children: ReactNode;
}) {
  return (
    <div className={className} aria-hidden="true" inert>
      <I18nProvider locale={locale}>{children}</I18nProvider>
    </div>
  );
}

/**
 * A feature's own words merged in the page's language. The app's feature providers (`CardsI18n`,
 * `WriterI18n`) take the language from the signed-in student's setting, which the site, with no one
 * signed in, always has as English.
 */
export function FeatureWords({
  catalog,
  locale,
  children,
}: {
  catalog: Readonly<Record<SiteLocale, Readonly<Record<string, string>>>>;
  locale: SiteLocale;
  children: ReactNode;
}) {
  const intl = useIntl();
  // The app's catalog is plain ICU strings (`lib/i18n/messages.ts`), never pre-parsed.
  const own = Object.fromEntries(
    Object.entries(intl.messages).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
  return (
    <IntlProvider
      locale={intl.locale}
      messages={{ ...own, ...catalog[locale] }}
      defaultLocale={intl.defaultLocale}
    >
      {children}
    </IntlProvider>
  );
}
