import type { IntlShape } from "react-intl";
import { ApiError } from "../../lib/api";
import type { Locale } from "../../lib/i18n/locales";
import type { MessageId } from "../../lib/i18n/messages";

/**
 * A billing refusal in words (21-plans-usage-billing-architecture.md §7.2): the backend's own message
 * where it sent one, in the account's language; the catalog's by code where it did not; never a code.
 */
const CODES: Readonly<Record<string, MessageId>> = {
  billing_unavailable: "plans.refused.unavailable",
  already_subscribed: "plans.refused.subscribed",
  activation_key_invalid: "plan.key.invalid",
};

export interface Refusal {
  message: string;
  /** The language `message` is in when it is the backend's, which may not be the interface's. */
  language: Locale | null;
  /** The failing response's reference, for a secondary place. */
  reference: string | null;
}

export function refusalOf(error: unknown, intl: IntlShape): Refusal {
  if (error instanceof ApiError) {
    if (error.serverMessage !== null) {
      return {
        message: error.serverMessage,
        language: error.serverMessageLanguage,
        reference: error.correlationId,
      };
    }
    const id = error.code === null ? undefined : CODES[error.code];
    if (id !== undefined) {
      return {
        message: intl.formatMessage({ id }),
        language: null,
        reference: error.correlationId,
      };
    }
    if (error.kind === "network" || error.kind === "timeout") {
      return {
        message: intl.formatMessage({ id: "plans.cantConnect" }),
        language: null,
        reference: null,
      };
    }
    return {
      message: intl.formatMessage({ id: "chat.failed.unexpected" }),
      language: null,
      reference: error.correlationId,
    };
  }
  return {
    message: intl.formatMessage({ id: "chat.failed.unexpected" }),
    language: null,
    reference: null,
  };
}

/** Refusals that show the page's idea of the plan was stale: read it again (§13.1). */
export const STALE_PLAN_CODES: ReadonlySet<string> = new Set([
  "not_entitled",
  "free_allowance_exhausted",
  "already_subscribed",
  "no_billing_account",
  "seat_already_held",
]);
