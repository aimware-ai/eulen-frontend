import { useIntl } from "react-intl";
import type { AuthFailure } from "../../lib/auth";
import type { MessageId } from "../../lib/i18n/messages";

/** The sentence a form shows for a refused step: what happened and what to do next (ux-writing). */
const FAILURE_MESSAGE: Record<AuthFailure, MessageId> = {
  invalid_credentials: "auth.error.invalidCredentials",
  email_not_confirmed: "auth.error.emailNotConfirmed",
  weak_password: "auth.error.weakPassword",
  same_password: "auth.error.samePassword",
  password_too_long: "auth.error.passwordTooLong",
  email_invalid: "auth.error.emailInvalid",
  captcha_failed: "auth.error.captcha",
  rate_limited: "auth.error.rateLimited",
  connection: "auth.error.connection",
  signup_disabled: "auth.error.signupDisabled",
  email_taken: "auth.error.emailTaken",
  code_invalid: "auth.error.codeInvalid",
  code_required: "auth.error.codeRequired",
  link_expired: "auth.error.unexpected",
  link_other_browser: "auth.error.unexpected",
  provider_denied: "auth.error.unexpected",
  unexpected: "auth.error.unexpected",
};

export function failureMessageId(failure: AuthFailure): MessageId {
  return FAILURE_MESSAGE[failure];
}

/** `t(id, values)`, typed to the catalog. */
export function useT(): (id: MessageId, values?: Record<string, string>) => string {
  const intl = useIntl();
  return (id, values) => intl.formatMessage({ id }, values);
}

/** A typed address, normalized as the server will read it: surrounding spaces removed. */
export function normalizeEmail(value: string): string {
  return value.trim();
}
