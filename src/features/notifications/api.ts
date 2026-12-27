import { z } from "../../lib/api/zod";
import type { ApiClient, Page } from "../../lib/api";

/**
 * The account's in-app notifications, as `eulen-backend` serves them (`eulen/retention/router.py`,
 * `NotificationResponse`; 27-notifications.md §4): durable rows of facts, never sentences. The app writes
 * the words (`content.ts`).
 */

const timestamp = z.iso.datetime({ offset: true });

/**
 * One notification. `category` is kept as a string: the backend may add one, and a category this app
 * does not know is left out where the list is drawn, not refused here (FRONTEND_TECH_STACK.md §4.2
 * item 4). `thread_id` is where it happened, when the backend can say (a task's result).
 */
export const notificationSchema = z.object({
  id: z.uuid(),
  category: z.string(),
  payload: z.record(z.string(), z.unknown()),
  read_at: timestamp.nullable(),
  created_at: timestamp,
  thread_id: z.uuid().nullable().default(null),
});
export type AppNotification = z.output<typeof notificationSchema>;

const notificationsSchema = z.array(notificationSchema);

/** `{count}`: the unread count, from the unread-count route and from marking read. */
const countSchema = z.object({ count: z.number().int().nonnegative() });

/** A page of the list, as the app asks for it. */
export const PAGE_SIZE = 50;

/** One page of the account's notifications, newest first; the next page's cursor, or null on the last. */
export function listNotifications(
  client: ApiClient,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<Page<AppNotification[]>> {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
  if (cursor !== null) params.set("cursor", cursor);
  return client.requestPage({
    method: "GET",
    path: `/v1/notifications?${params.toString()}`,
    schema: notificationsSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

/** How many in-app notifications are unread: the backend's count, for the rail's badge. */
export async function fetchUnreadCount(client: ApiClient, signal?: AbortSignal): Promise<number> {
  const { count } = await client.request({
    method: "GET",
    path: "/v1/notifications/unread-count",
    schema: countSchema,
    ...(signal === undefined ? {} : { signal }),
  });
  return count;
}

/**
 * `POST /v1/notifications/read`'s answer: the unread count left, and the one instant this request wrote
 * on every row it marked (null when it marked none). Rows read before keep their own instant, so the
 * stamp names exactly what this request marked, loaded or not.
 */
const markedSchema = z.object({
  count: z.number().int().nonnegative(),
  read_at: timestamp.nullable(),
});
export type Marked = z.output<typeof markedSchema>;

/**
 * Marks read every notification at or before `through` (newest-first order), leaving later ones unread.
 * Idempotent and never un-reads, so it may be retried freely.
 */
export function markReadThrough(client: ApiClient, through: string): Promise<Marked> {
  return client.request({
    method: "POST",
    path: "/v1/notifications/read",
    automatic: true,
    body: { through },
    schema: markedSchema,
  });
}

/**
 * `notification` on `GET /v1/events`: the row's id, category and facts (`chat/streaming.py`,
 * `notification_event`).
 */
export const notificationEventSchema = z.object({
  id: z.uuid(),
  category: z.string(),
  payload: z.record(z.string(), z.unknown()).default({}),
});
export type NotificationEvent = z.output<typeof notificationEventSchema>;

/** The account's notification stream (§7.5 of the backend's architecture). */
export const EVENTS_PATH = "/v1/events";
