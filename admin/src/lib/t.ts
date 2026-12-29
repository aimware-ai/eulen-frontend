import { useMemo } from "react";
import { useIntl } from "react-intl";
import type { AdminMessageId } from "./messages";

type Values = Readonly<Record<string, string | number | Date | boolean | null | undefined>>;

export type Translate = (id: AdminMessageId, values?: Values) => string;

/** The admin's words, by name. */
export function useT(): Translate {
  const intl = useIntl();
  return useMemo(() => (id, values) => intl.formatMessage({ id }, values), [intl]);
}
