import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";

/**
 * One open announcement, as `GET /v1/announcements` returns it (`eulen-backend`
 * `eulen/retention/router.py`, `AnnouncementResponse`): its stable id, and its words in the account's
 * own language, which `language` names.
 */
export const announcementSchema = z.object({
  id: z.uuid(),
  language: z.enum(["en", "ar"]),
  title: z.string(),
  body: z.string().nullable(),
  published_at: z.iso.datetime({ offset: true }),
});

export type Announcement = z.output<typeof announcementSchema>;

const openAnnouncementsSchema = z.array(announcementSchema);

/** `PUT /v1/announcements/{id}/dismissal`'s answer (`DismissalResponse`). */
const dismissalSchema = z.object({
  announcement_id: z.uuid(),
  dismissed_at: z.iso.datetime({ offset: true }),
});

/**
 * What the account is shown: published, not withdrawn and not dismissed on any device, newest
 * first. The backend decides all of it (D28).
 */
export function fetchOpenAnnouncements(
  client: ApiClient,
  signal?: AbortSignal,
): Promise<Announcement[]> {
  return client.request({
    method: "GET",
    path: "/v1/announcements",
    schema: openAnnouncementsSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

/**
 * Records that the account closed `announcementId`, on every device and for good. Idempotent: a
 * repeat, or two devices at once, leave one dismissal and both succeed, so the client may retry it
 * freely. An unknown id is a `not_found` `ApiError`, which is not retried.
 */
export async function dismissAnnouncement(
  client: ApiClient,
  announcementId: string,
): Promise<void> {
  await client.request({
    method: "PUT",
    path: `/v1/announcements/${encodeURIComponent(announcementId)}/dismissal`,
    schema: dismissalSchema,
  });
}
