import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";

/**
 * Profile pictures and presence, as `eulen-backend` serves them (its §16.6; `eulen/accounts/schemas.py`
 * `PictureResponse`, `OwnPictureResponse`, `MyPictureResponse`, `PictureCapabilities`;
 * `eulen/agent/schemas.py` `PresenceResponse`, `PresenceSnapshotResponse`, `OwnPresenceResponse`; the
 * `presence` and `presence_snapshot` stream events of `eulen/agent/presence.py`).
 */

export const PRESENCE_STATE = z.enum(["online", "away", "busy", "offline"]);
export const PRESENCE_MODE = z.enum(["automatic", "busy", "invisible"]);
export type PresenceMode = z.output<typeof PRESENCE_MODE>;

/** A person's picture: an id that names the same pixels for good, fetched with `fetchPicture`. */
export const pictureSchema = z.object({ id: z.uuid() });
export type Picture = z.output<typeof pictureSchema>;

/** The account's own picture, with where it came from: what removing it will leave. */
export const ownPictureSchema = pictureSchema.extend({ source: z.enum(["upload", "provider"]) });
export type OwnPicture = z.output<typeof ownPictureSchema>;

/** A person's presence as last shown. `version` only grows; the highest one seen wins. */
export const presenceSchema = z.object({
  state: PRESENCE_STATE,
  version: z.number().int().nonnegative(),
});
export type Presence = z.output<typeof presenceSchema>;

const personPresenceSchema = presenceSchema.extend({ user_id: z.uuid() });

/** `GET /v1/presence`, and the data of the stream's `presence_snapshot` event. */
export const presenceSnapshotSchema = z.object({
  mode: PRESENCE_MODE,
  people: z.array(personPresenceSchema),
  activity_interval_seconds: z.number().int().positive(),
});
export type PresenceSnapshot = z.output<typeof presenceSnapshotSchema>;

/** One person's change, from the stream's `presence` event. `mode` is sent to the person alone. */
export const presenceChangeSchema = personPresenceSchema.extend({ mode: PRESENCE_MODE.optional() });
export type PresenceChange = z.output<typeof presenceChangeSchema>;

/**
 * From the stream's `picture` event: the person's picture is no longer the one a viewer may hold —
 * an operator removed it — and `picture` is the one shown now, or null for initials.
 */
export const pictureChangeSchema = z.object({
  user_id: z.uuid(),
  picture: pictureSchema.nullable(),
});
export type PictureChange = z.output<typeof pictureChangeSchema>;

/** `PUT /v1/me/presence`'s answer. */
const ownPresenceSchema = presenceSchema.extend({ mode: PRESENCE_MODE });
export type OwnPresence = z.output<typeof ownPresenceSchema>;

/** `GET /v1/capabilities/pictures`: what an upload may be, and the sizes pictures are served at. */
export const pictureCapabilitiesSchema = z.object({
  accepted_types: z.array(z.string()).nonempty(),
  max_bytes: z.number().int().positive(),
  min_side: z.number().int().positive(),
  sizes: z.array(z.number().int().positive()).nonempty(),
});
export type PictureCapabilities = z.output<typeof pictureCapabilitiesSchema>;

/** `PUT` and `DELETE /v1/me/picture`: the picture the account shows now, or none. */
const myPictureSchema = z.object({ picture: ownPictureSchema.nullable() });

export function fetchPictureCapabilities(
  client: ApiClient,
  signal?: AbortSignal,
): Promise<PictureCapabilities> {
  return client.request({
    method: "GET",
    path: "/v1/capabilities/pictures",
    schema: pictureCapabilitiesSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

/**
 * One served size of a picture, as WebP bytes. The backend answers `not_found` alike for a picture
 * that is gone and one this account may not see.
 */
export function fetchPicture(
  client: ApiClient,
  pictureId: string,
  size: number,
  signal?: AbortSignal,
): Promise<Blob> {
  return client.requestBytes({
    path: `/v1/pictures/${encodeURIComponent(pictureId)}?size=${size}`,
    accept: "image/webp",
    ...(signal === undefined ? {} : { signal }),
  });
}

/**
 * Makes `file` the account's picture. The backend decides by the bytes whether it is one and re-encodes
 * it; `PUT` is idempotent in effect, so a transient failure is retried with the whole file.
 */
export async function uploadPicture(
  client: ApiClient,
  file: Blob,
  onProgress?: (sent: number, total: number) => void,
  signal?: AbortSignal,
): Promise<OwnPicture | null> {
  const answer = await client.upload({
    method: "PUT",
    path: "/v1/me/picture",
    body: file,
    schema: myPictureSchema,
    ...(onProgress === undefined ? {} : { onProgress }),
    ...(signal === undefined ? {} : { signal }),
  });
  return answer.picture;
}

/** Removes the picture shown, and resolves with the one shown now: the provider's, or none. */
export async function removePicture(client: ApiClient): Promise<OwnPicture | null> {
  const answer = await client.request({
    method: "DELETE",
    path: "/v1/me/picture",
    schema: myPictureSchema,
  });
  return answer.picture;
}

export function fetchPresence(client: ApiClient, signal?: AbortSignal): Promise<PresenceSnapshot> {
  return client.request({
    method: "GET",
    path: "/v1/presence",
    schema: presenceSnapshotSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

export function setPresenceMode(client: ApiClient, mode: PresenceMode): Promise<OwnPresence> {
  return client.request({
    method: "PUT",
    path: "/v1/me/presence",
    body: { mode },
    schema: ownPresenceSchema,
  });
}

/** Tells the backend the student was active. Not retried: the next activity reports again. */
export async function reportActivity(client: ApiClient): Promise<void> {
  await client.request({
    method: "POST",
    path: "/v1/presence/activity",
    schema: z.undefined(),
    automatic: true,
  });
}
