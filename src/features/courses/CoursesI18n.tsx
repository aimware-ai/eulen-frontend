import { type ReactNode, useMemo } from "react";
import { IntlProvider, useIntl } from "react-intl";
import { useLocale } from "../../lib/i18n/preference";
import { COURSES_MESSAGES } from "./messages";

/**
 * The Courses section's language: the words above it, and the section's own
 * (`messages.ts`), merged here at run time. They load with the section, not with the first
 * page. Inside the Library's and Flashcards' own, so a course page shows their rows in their words.
 */
export function CoursesI18n({ children }: { children: ReactNode }) {
  const intl = useIntl();
  const locale = useLocale();
  const messages = useMemo(
    () => ({ ...intl.messages, ...COURSES_MESSAGES[locale] }),
    [intl.messages, locale],
  );
  return (
    <IntlProvider locale={intl.locale} messages={messages} defaultLocale={intl.defaultLocale}>
      {children}
    </IntlProvider>
  );
}
