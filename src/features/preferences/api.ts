import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";
import { ownPictureSchema, PRESENCE_MODE } from "../people/api";

const referenceEntitySchema = z.object({ id: z.uuid(), name: z.string() });

/**
 * The signed-in account, as `GET /v1/me` and `PATCH /v1/me/preferences` return it (`eulen-backend`
 * `eulen/accounts/schemas.py`, `MeResponse`).
 */
export const meSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  email_verified: z.boolean(),
  role: z.enum(["student", "teacher"]).nullable(),
  display_name: z.string().nullable(),
  /** The account's own picture and where it came from (`eulen-backend` §16.6; `features/people`). */
  picture: ownPictureSchema.nullable(),
  /** Whether changing the picture is turned off for this account: an upload is then refused. */
  picture_suspended: z.boolean(),
  /** How the student's presence is shown to the people they study with (§16.6). */
  presence_mode: PRESENCE_MODE,
  residence: z.string().nullable(),
  university: referenceEntitySchema.nullable(),
  major: referenceEntitySchema.nullable(),
  preferred_language: z.enum(["en", "ar"]),
  web_search_enabled: z.boolean(),
  sounds_enabled: z.boolean(),
  reduce_motion: z.boolean(),
  reasoning_default: z.string(),
  council_reasoning_default: z.string(),
  timezone: z.string().nullable(),
  created_at: z.iso.datetime({ offset: true }),
});

export type Me = z.output<typeof meSchema>;

/** The presentation preferences the client applies itself: interface sounds (D4) and reduce motion (D10). */
export type PreferenceName = "sounds_enabled" | "reduce_motion";

/**
 * The account. The first read for a new sign-in creates it; where the backend asks for proof of a
 * person first (`captcha_required`), the read is made again with the security check's token.
 */
export function fetchMe(
  client: ApiClient,
  signal?: AbortSignal,
  turnstileToken?: string,
): Promise<Me> {
  return client.request({
    method: "GET",
    path: "/v1/me",
    schema: meSchema,
    ...(signal === undefined ? {} : { signal }),
    ...(turnstileToken === undefined ? {} : { turnstileToken }),
  });
}

/**
 * Sets one preference to `value`. The body carries the value itself, not a change to it, so sending it
 * again sets the same value: the request is repeatable, and the `Idempotency-Key` lets the API client
 * retry it after a failure whose outcome is unknown (`retry.ts`). The backend does not need to recognise
 * the key for that to hold. Absent fields are left as they are (`PreferencesPatch`).
 */
export function updatePreference(
  client: ApiClient,
  name: PreferenceName,
  value: boolean,
  idempotencyKey: string,
): Promise<Me> {
  return client.request({
    method: "PATCH",
    path: "/v1/me/preferences",
    body: { [name]: value },
    schema: meSchema,
    idempotencyKey,
  });
}

/**
 * Sets the account's language: every string the backend writes from then on, emails included, is in
 * it (`PreferencesPatch.preferred_language`, which has no gate). Repeatable, like `updatePreference`.
 */
export function updateLanguage(
  client: ApiClient,
  language: "en" | "ar",
  idempotencyKey: string,
): Promise<Me> {
  return client.request({
    method: "PATCH",
    path: "/v1/me/preferences",
    body: { preferred_language: language },
    schema: meSchema,
    idempotencyKey,
  });
}

/**
 * The account's preferences the backend acts on and the client only shows (`PreferencesPatch`):
 * - `reasoning_default`: how much Eulen thinks first, one of the levels `GET /v1/capabilities` lists,
 *   checked against the plan (blueprint §6.5);
 * - `council_reasoning_default`: Council's own level, settable only on a plan with Council;
 * - `web_search_enabled`: whether Eulen may search the web when it helps (§10.9);
 * - `timezone`: the IANA zone tasks and streak days are counted in, refused unless it is a real one.
 */
export type AccountPreference =
  "reasoning_default" | "council_reasoning_default" | "web_search_enabled" | "timezone";

/** Sets one of the account's preferences. Repeatable, like `updatePreference`. */
export function updateAccountPreference<Name extends AccountPreference>(
  client: ApiClient,
  name: Name,
  value: NonNullable<Me[Name]>,
  idempotencyKey: string,
): Promise<Me> {
  return client.request({
    method: "PATCH",
    path: "/v1/me/preferences",
    body: { [name]: value },
    schema: meSchema,
    idempotencyKey,
  });
}
