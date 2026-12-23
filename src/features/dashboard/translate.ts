import { useIntl } from "react-intl";
import type { MessageId } from "./messages";

/** `t(id, values)`, typed to every message the Dashboard can show. */
export function useTranslate(): (
  id: MessageId,
  values?: Record<string, string | number>,
) => string {
  const intl = useIntl();
  return (id, values) => intl.formatMessage({ id }, values);
}
