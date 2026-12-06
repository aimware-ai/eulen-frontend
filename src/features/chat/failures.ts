import type { IntlShape } from "react-intl";
import type { ToastInput } from "../../components/toast/toast";
import { ApiError } from "../../lib/api";
import type { MessageId } from "../../lib/i18n/messages";

/**
 * A failed action's toast, in plain words with a next step (CLAUDE.md §4.3): the backend's own message
 * where it sent one, else the catalog's by cause; "Try again" where repeating can help; the reference
 * ID in a secondary place (D9).
 */
export function failureToast(
  error: unknown,
  intl: IntlShape,
  title: string,
  retry: (() => void) | null,
  id?: string,
): ToastInput {
  const t = (key: MessageId) => intl.formatMessage({ id: key });
  let description = t("chat.failed.unexpected");
  let repeatable = false;
  let reference: string | null = null;
  let language: ToastInput["descriptionLanguage"];
  if (error instanceof ApiError) {
    reference = error.correlationId;
    repeatable = error.kind !== "signed_out" && error.retryable;
    if (error.serverMessage !== null) {
      description = error.serverMessage;
      language = error.serverMessageLanguage ?? undefined;
    } else if (error.kind === "signed_out") description = t("chat.failed.signedOut");
    else if (error.kind === "network" || error.kind === "timeout")
      description = t("chat.failed.connection");
    else if (error.retryable) description = t("chat.failed.later");
  }
  return {
    ...(id === undefined ? {} : { id }),
    status: "failure",
    title,
    description,
    ...(language === undefined ? {} : { descriptionLanguage: language }),
    ...(repeatable && retry !== null
      ? { action: { label: t("chat.tryAgain"), onAction: retry } }
      : {}),
    ...(reference === null ? {} : { referenceId: reference }),
  };
}
