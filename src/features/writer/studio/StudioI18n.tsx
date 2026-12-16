import { type ReactNode, useMemo } from "react";
import { IntlProvider, useIntl } from "react-intl";
import { useLocale } from "../../../lib/i18n/preference";
import type { MessageId } from "../messages";
import { WriterI18n } from "../WriterI18n";
import { STUDIO_MESSAGES, type StudioMessageId } from "./messages";

/** The Writer's words and the workspace's own, merged inside the screen's chunk as the Writer's are. */
function Own({ children }: { children: ReactNode }) {
  const intl = useIntl();
  const locale = useLocale();
  const messages = useMemo(
    () => ({ ...intl.messages, ...STUDIO_MESSAGES[locale] }),
    [intl.messages, locale],
  );
  return (
    <IntlProvider locale={intl.locale} messages={messages} defaultLocale={intl.defaultLocale}>
      {children}
    </IntlProvider>
  );
}

export function StudioI18n({ children }: { children: ReactNode }) {
  return (
    <WriterI18n>
      <Own>{children}</Own>
    </WriterI18n>
  );
}

export type StudioT = (
  id: MessageId | StudioMessageId,
  values?: Record<string, string | number>,
) => string;

export function useStudioT(): StudioT {
  const intl = useIntl();
  return (id, values) => intl.formatMessage({ id }, values);
}
