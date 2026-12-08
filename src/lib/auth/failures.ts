import {
  isAuthApiError,
  isAuthError,
  isAuthPKCECodeVerifierMissingError,
  isAuthRetryableFetchError,
  isAuthWeakPasswordError,
} from "@supabase/auth-js";

/**
 * What went wrong with a sign-in step, in the terms the screens explain to the student. Each comes
 * from the sign-in server's own `error_code` (GoTrue v2.197.0, as `eulen-backend` deploys it; codes
 * observed against that server on 2026-12-04), never from guessing at its message text.
 */
export type AuthFailure =
  /** The email and password do not match an account. */
  | "invalid_credentials"
  /** The account exists but its email is not confirmed yet; the server refuses password sign-in. */
  | "email_not_confirmed"
  /** The server refused the password as too weak. */
  | "weak_password"
  /** The new password is the one the account already has. */
  | "same_password"
  /** The password is longer than the sign-in server stores (`passwordTooLong`). */
  | "password_too_long"
  /** The server did not accept the address. */
  | "email_invalid"
  /** The captcha check failed or expired. */
  | "captcha_failed"
  /** Too many attempts; the server asks to wait. */
  | "rate_limited"
  /** The sign-in server could not be reached. */
  | "connection"
  /** The link was used already, or expired. */
  | "link_expired"
  /** The link opened in a browser that did not start the flow, so it cannot be finished here. */
  | "link_other_browser"
  /** The student cancelled at Google or Facebook, or the provider refused. */
  | "provider_denied"
  /** New accounts are turned off on the server. */
  | "signup_disabled"
  /** Another account already uses the address (changing the email). */
  | "email_taken"
  /** The code sent to the account's email does not match, or has expired (changing the password). */
  | "code_invalid"
  /**
   * The server asks for a code sent to the account's email before it changes the password: its policy
   * (`GOTRUE_SECURITY_UPDATE_PASSWORD_REQUIRE_REAUTHENTICATION`), never assumed by the client.
   */
  | "code_required"
  /** Anything else: shown with a generic next step. */
  | "unexpected";

const BY_CODE: Readonly<Record<string, AuthFailure>> = {
  invalid_credentials: "invalid_credentials",
  email_not_confirmed: "email_not_confirmed",
  weak_password: "weak_password",
  same_password: "same_password",
  email_address_invalid: "email_invalid",
  validation_failed: "email_invalid",
  email_exists: "email_taken",
  reauthentication_not_valid: "code_invalid",
  reauthentication_needed: "code_required",
  captcha_failed: "captcha_failed",
  over_request_rate_limit: "rate_limited",
  over_email_send_rate_limit: "rate_limited",
  otp_expired: "link_expired",
  flow_state_expired: "link_expired",
  flow_state_not_found: "link_expired",
  bad_code_verifier: "link_expired",
  signup_disabled: "signup_disabled",
  email_provider_disabled: "signup_disabled",
};

/** The failure a sign-in server error stands for. */
export function failureOf(error: unknown): AuthFailure {
  if (isAuthRetryableFetchError(error)) return "connection";
  if (isAuthPKCECodeVerifierMissingError(error)) return "link_other_browser";
  if (isAuthWeakPasswordError(error)) return "weak_password";
  if (isAuthApiError(error) || isAuthError(error)) {
    const byCode = error.code === undefined ? undefined : BY_CODE[error.code];
    if (byCode !== undefined) return byCode;
    if (error.status === 429) return "rate_limited";
  }
  if (error instanceof TypeError) return "connection";
  return "unexpected";
}

/**
 * The failure an auth redirect reports in its address (`error`, `error_code`), for example a link
 * that expired, or a student who cancelled at the provider.
 */
export function failureOfRedirect(error: string, errorCode: string | null): AuthFailure {
  if (errorCode !== null && BY_CODE[errorCode] !== undefined) return BY_CODE[errorCode];
  // An expired email link arrives as `access_denied` with `otp_expired`, matched above; a provider's
  // refusal or a cancelled consent screen arrives as `access_denied` on its own.
  if (error === "access_denied") return "provider_denied";
  return "unexpected";
}

/** A short, safe description of an error for the log: its kind, code and status, never its text. */
export function describeError(error: unknown): {
  name: string;
  code: string | null;
  status: number | null;
} {
  if (isAuthError(error)) {
    return { name: error.name, code: error.code ?? null, status: error.status ?? null };
  }
  return { name: error instanceof Error ? error.name : typeof error, code: null, status: null };
}
