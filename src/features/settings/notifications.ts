import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "../../lib/api/zod";
import { type ApiClient, useApiClient } from "../../lib/api";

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

/** One switch. The answer is the whole set, which replaces the cached one. Repeatable. */
function setEmailPreference(
  client: ApiClient,
  category: string,
  enabled: boolean,
  idempotencyKey: string,
) {
  return client.request({
    method: "PATCH",
    path: "/v1/notifications/preferences",
    body: { category, channel: "email", enabled },
    schema: preferencesSchema,
    idempotencyKey,
  });
}

export function useNotificationPreferences() {
  const client = useApiClient();
  return useQuery({
    queryKey: NOTIFICATION_PREFERENCES_KEY,
    queryFn: ({ signal }) => fetchPreferences(client, signal),
  });
}

/**
 * Turns one kind of email on or off, at once in the cache, and saved in the background in the order
 * chosen. A refusal puts back what the backend last said (its answer of the whole set, or a fresh read).
 */
export function useSetEmailPreference() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["notifications", "preferences", "write"],
    scope: { id: "notification-preferences" },
    networkMode: "always",
    mutationFn: ({ category, enabled }: { category: string; enabled: boolean }) =>
      setEmailPreference(client, category, enabled, crypto.randomUUID()),
    onMutate: ({ category, enabled }) => {
      queryClient.setQueryData<NotificationPreference[]>(NOTIFICATION_PREFERENCES_KEY, (all) =>
        all?.map((each) => (each.category === category ? { ...each, email: enabled } : each)),
      );
    },
    onSuccess: (all) => queryClient.setQueryData(NOTIFICATION_PREFERENCES_KEY, all),
    onError: () => queryClient.invalidateQueries({ queryKey: NOTIFICATION_PREFERENCES_KEY }),
  });
}
