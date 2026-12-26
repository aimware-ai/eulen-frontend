import type { ApiClient } from "../../lib/api";
import type { Locale } from "../../lib/i18n/locales";
import { consentSchema, type Consent } from "../preferences/api";

/**
 * Records that the person accepted the texts' `version`, as they were shown in `language`
 * (`POST /v1/me/consent`): the Terms, the Privacy Policy, processing outside the Kingdom, and being 18 or
 * over. Repeatable: the backend keeps the first record of a version and answers the same.
 */
export function acceptTexts(
  client: ApiClient,
  version: string,
  language: Locale,
  idempotencyKey: string,
): Promise<Consent> {
  return client.request({
    method: "POST",
    path: "/v1/me/consent",
    body: {
      version,
      language,
      terms: true,
      privacy_policy: true,
      processing_abroad: true,
      adult: true,
    },
    schema: consentSchema,
    idempotencyKey,
  });
}
