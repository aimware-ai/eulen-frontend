import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "../../lib/api/zod";
import { type ApiClient, useApiClient } from "../../lib/api";
import { NOTIFICATIONS_KEY, UNREAD_KEY } from "../notifications/queries";

/**
 * The account's notification settings, as eulen-backend serves them (`eulen/retention/router.py`,
 * `/v1/notifications/preferences`): every category with its in-app and email switch, defaults included,
 * so the client never infers a default. Categories are read as strings; the screen shows the ones it
 * has words for (`components/AuthEmail.md` §7.2).
 */
const preferenceSchema = z.object({
  category: z.string(),
  in_app: z.boolean(),
  email: z.boolean(),
});
const preferencesSchema = z.array(preferenceSchema);
export type NotificationPreference = z.output<typeof preferenceSchema>;

export const NOTIFICATION_PREFERENCES_KEY = ["notifications", "preferences"] as const;

function fetchPreferences(client: ApiClient, signal?: AbortSignal) {
  return client.request({
    method: "GET",
    path: "/v1/notifications/preferences",
    schema: preferencesSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

/** Where a notification reaches the student: in Eulen's own feed, or by email. */
export type NotificationChannel = "in_app" | "email";

/** One switch. The answer is the whole set, which replaces the cached one. Repeatable. */
function setPreference(
  client: ApiClient,
  change: PreferenceChange,
  idempotencyKey: string,
): Promise<NotificationPreference[]> {
  return client.request({
    method: "PATCH",
    path: "/v1/notifications/preferences",
    body: change,
    schema: preferencesSchema,
    idempotencyKey,
  });
}

export interface PreferenceChange {
  category: string;
  channel: NotificationChannel;
  enabled: boolean;
}

export function useNotificationPreferences() {
  const client = useApiClient();
  return useQuery({
    queryKey: NOTIFICATION_PREFERENCES_KEY,
    queryFn: ({ signal }) => fetchPreferences(client, signal),
  });
}

/**
 * The notification centre's feed and its unread count (`features/notifications`). The backend decides
 * from the in-Eulen switch whether each new notification is kept for the feed, so both are read again
 * after it changes, and never drift from what the backend holds.
 */
const FEED_KEYS = [NOTIFICATIONS_KEY, UNREAD_KEY] as const;

/**
 * Turns one kind of notification on or off on one channel, at once in the cache, and saved in the
 * background in the order chosen. A refusal puts back what the backend last said (its answer of the
 * whole set, or a fresh read).
 */
export function useSetNotificationPreference() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["notifications", "preferences", "write"],
    scope: { id: "notification-preferences" },
    networkMode: "always",
    mutationFn: (change: PreferenceChange) => setPreference(client, change, crypto.randomUUID()),
    onMutate: ({ category, channel, enabled }) => {
      queryClient.setQueryData<NotificationPreference[]>(NOTIFICATION_PREFERENCES_KEY, (all) =>
        all?.map((each) => (each.category === category ? { ...each, [channel]: enabled } : each)),
      );
    },
    onSuccess: async (all, { channel }) => {
      // A read sent before this write could answer after it with the switches as they were.
      await queryClient.cancelQueries({ queryKey: NOTIFICATION_PREFERENCES_KEY });
      queryClient.setQueryData(NOTIFICATION_PREFERENCES_KEY, all);
      if (channel === "in_app") {
        for (const key of FEED_KEYS) void queryClient.invalidateQueries({ queryKey: key });
      }
    },
    onError: () => queryClient.invalidateQueries({ queryKey: NOTIFICATION_PREFERENCES_KEY }),
  });
}
