import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";
import { ownPictureSchema, PRESENCE_MODE } from "../people/api";

const referenceEntitySchema = z.object({ id: z.uuid(), name: z.string() });

/**
 * What a person does (`eulen-backend` §5.4, §32.24): a student studies courses and sits exams, a lecturer
 * teaches them and writes and marks the exams, a researcher is assumed to do neither.
 */
export const ROLES = ["student", "lecturer", "researcher"] as const;
export type Role = (typeof ROLES)[number];

/** What setup can still have to ask, in the order it asks it (`MeResponse.profile_missing`). */
const PROFILE_FIELDS = ["country", "role", "university", "major", "academic_year"] as const;
export type ProfileField = (typeof PROFILE_FIELDS)[number];

/**
 * Whether the account has accepted the Terms and Privacy Policy in force (`eulen-backend`
 * `ConsentResponse`). While `required`, the backend refuses whatever creates or changes work.
 */
export const consentSchema = z.object({
  required: z.boolean(),
  /** Never accepted, or an older version was; null when nothing is asked. */
  reason: z.enum(["not_given", "outdated"]).nullable(),
  /** The version in force, by its day: what to show, and what to send back. */
  version: z.iso.date(),
  accepted_version: z.iso.date().nullable(),
  accepted_at: z.iso.datetime({ offset: true }).nullable(),
});
export type Consent = z.output<typeof consentSchema>;

/**
 * The signed-in account, as `GET /v1/me` and `PATCH /v1/me/preferences` return it (`eulen-backend`
 * `eulen/accounts/schemas.py`, `MeResponse`).
 */
export const meSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  email_verified: z.boolean(),
  role: z.enum(ROLES).nullable(),
  display_name: z.string().nullable(),
  /** The account's own picture and where it came from (`eulen-backend` §16.6; `features/people`). */
  picture: ownPictureSchema.nullable(),
  /** Whether changing the picture is turned off for this account: an upload is then refused. */
  picture_suspended: z.boolean(),
  /** How the student's presence is shown to the people they study with (§16.6). */
  presence_mode: PRESENCE_MODE,
  residence: z.string().nullable(),
  /** Where they study or work, by its ISO code; its universities are the ones offered. */
  country: z.string().nullable(),
  university: referenceEntitySchema.nullable(),
  major: referenceEntitySchema.nullable(),
  /** The year of study a student is in, 1 to 6; null for anyone else. */
  academic_year: z.number().int().nullable(),
  /**
   * Whether this student or lecturer said their university is not in the catalogue (§32.24): then they
   * hold no university or major and owe neither. Absent from a backend that has not published it: not said.
   */
  university_unlisted: z.boolean().default(false),
  /** What the role needs and the profile does not hold: setup shows while this lists anything. */
  profile_missing: z.array(z.enum(PROFILE_FIELDS)),
  preferred_language: z.enum(["en", "ar"]),
  web_search_enabled: z.boolean(),
  /**
   * The day of the texts that turn web search on, for someone who never chose and has not accepted them
   * (eulen-backend §32.160): Settings says it is coming, and the consent step that it comes with agreeing.
   * Null where it changes nothing for them. Absent from a backend that has not published it.
   */
  web_search_on_from: z.iso.date().nullish(),
  sounds_enabled: z.boolean(),
  reduce_motion: z.boolean(),
  /**
   * Whether a message sent while the usage window has nothing left waits and is sent when it has
   * something again, and a task's run is booked again then (founder decision 2026-12-13); off, they are refused or skipped.
   * Absent from a backend that has not published it: nothing waits there, and Settings offers no switch.
   */
  auto_resume: z.boolean().optional(),
  /**
   * When, on their own clock, the student asked to be reminded to study ("18:30"), or null for no
   * reminder. Absent from a backend that has not published it: Settings offers no reminder then.
   */
  study_reminder_time: z.iso
    .time()
    .transform((time) => time.slice(0, 5))
    .nullable()
    .optional(),
  reasoning_default: z.string(),
  council_reasoning_default: z.string(),
  timezone: z.string().nullable(),
  created_at: z.iso.datetime({ offset: true }),
  /**
   * Whether this account is its institution's one designated admin (36-institution.md B1): the rail
   * shows Institution only then. Absent from a backend that has not published it: not the admin.
   */
  institution_admin: z.boolean().default(false),
  /** Absent from a backend that has not published it: nothing is asked. */
  consent: consentSchema.optional(),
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
 * - `timezone`: the IANA zone tasks and streak days are counted in, refused unless it is a real one;
 * - `auto_resume`: whether work the usage window cannot hold waits for it, with no gate;
 * - `study_reminder_time`: when to be reminded to study, null for never, refused without a time zone.
 */
export type AccountPreference =
  | "reasoning_default"
  | "council_reasoning_default"
  | "web_search_enabled"
  | "timezone"
  | "auto_resume"
  | "study_reminder_time";

/** What one of them can be set to: only the reminder can be set to nothing. */
export type AccountPreferenceValue<Name extends AccountPreference> =
  NonNullable<Me[Name]> | (Name extends "study_reminder_time" ? null : never);

/**
 * `PATCH /v1/me/profile`'s fields (`ProfilePatch`): each optional, and `null` clears one. University and
 * major are picked from the catalogue (`GET /v1/catalogue/universities` and a university's majors) and
 * sent by id; a major must be one the university offers, and is never taken without one. An edit of the
 * country, role or studies is refused unless the profile then holds everything its role needs.
 */
export interface ProfileChange {
  display_name?: string | null;
  country?: string | null;
  role?: Role | null;
  university_id?: string | null;
  major_id?: string | null;
  academic_year?: number | null;
  residence?: string | null;
  /** A student's or lecturer's university is not in the catalogue: the university and major are cleared. */
  university_unlisted?: boolean;
}

/** Something the backend has to say about an edit, in its own fixed words (`SignalResponse`). */
const signalSchema = z.object({ name: z.string(), message: z.string() });

const profileResponseSchema = z.object({
  me: meSchema,
  signals: z.array(signalSchema).default([]),
});
export type ProfileResponse = z.output<typeof profileResponseSchema>;

/**
 * Changes the profile. The answer is the account as it now is, and anything Eulen says about the change
 * (`profile.context_changed` when the university or major moved, blueprint §5.10). Repeatable: the body
 * holds the values themselves.
 */
export function updateProfile(
  client: ApiClient,
  change: ProfileChange,
  idempotencyKey: string,
): Promise<ProfileResponse> {
  return client.request({
    method: "PATCH",
    path: "/v1/me/profile",
    body: change,
    schema: profileResponseSchema,
    idempotencyKey,
  });
}

/** Deletes the account (`DELETE /v1/me`): from view at once, with no restore (blueprint §9.9). */
export async function deleteAccount(client: ApiClient): Promise<void> {
  await client.request({ method: "DELETE", path: "/v1/me", schema: z.undefined() });
}

/** Sets one of the account's preferences. Repeatable, like `updatePreference`. */
export function updateAccountPreference<Name extends AccountPreference>(
  client: ApiClient,
  name: Name,
  value: AccountPreferenceValue<Name>,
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
