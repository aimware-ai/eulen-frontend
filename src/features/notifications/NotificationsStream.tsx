import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useRef } from "react";
import { createIntl, createIntlCache, useIntl } from "react-intl";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { useLocale } from "../../lib/i18n/preference";
import { logger } from "../../lib/log/log";
import { cue } from "../../lib/sound/sound";
import { EVENTS_PATH, notificationEventSchema } from "./api";
import { describe, isNews, linkTo } from "./content";
import { NOTIFICATION_MESSAGES } from "./messages";
import {
  flatten,
  type NotificationPages,
  NOTIFICATIONS_KEY,
  refreshNotifications,
  useNotifications,
} from "./queries";

const log = logger("notifications", "stream");

const cache = createIntlCache();

/** The page that lists them: an arrival there is announced by the page, not toasted (§7). */
const PAGE_PATH = "/notifications";

/**
 * The account's notification stream, live (27-notifications.md §7): one per signed-in tab, opened once
 * this tab knows its newest notification, kept open by the shared SSE client and resumed with
 * `Last-Event-ID`. Each arrival refreshes the list and the count; one that is news to this tab is said
 * once, as a toast with the `ready` cue, unless the student is on the page or the tab is hidden. Loaded
 * after the first screen (`NotificationsSlot`), so none of it is in the first route's script.
 */
export function NotificationsStream() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const router = useRouter();
  const appIntl = useIntl();
  const locale = useLocale();
  const list = useNotifications();
  const loaded = list.data !== undefined;
  // The newest notification this tab knew before it began to follow: anything older is a replay.
  const known = useRef<string | null>(null);
  // The toast's words: the app's and the notifications' own, in the interface's language now.
  const intl = useMemo(
    () =>
      createIntl(
        {
          locale: appIntl.locale,
          defaultLocale: appIntl.defaultLocale,
          messages: { ...appIntl.messages, ...NOTIFICATION_MESSAGES[locale] },
        },
        cache,
      ),
    [appIntl, locale],
  );
  const intlRef = useRef(intl);
  useEffect(() => {
    intlRef.current = intl;
  }, [intl]);

  useEffect(() => {
    if (!loaded) return undefined;
    known.current =
      flatten(queryClient.getQueryData<NotificationPages>(NOTIFICATIONS_KEY))[0]?.created_at ??
      null;

    const arrived = async (id: string) => {
      await refreshNotifications(queryClient);
      const row = flatten(queryClient.getQueryData<NotificationPages>(NOTIFICATIONS_KEY)).find(
        (candidate) => candidate.id === id,
      );
      // Switched off in-app since, or not one this tab can find: the count is already right.
      if (row === undefined) return;
      if (!isNews(row.created_at, known.current)) return;
      known.current = row.created_at;
      if (document.visibilityState !== "visible") return;
      if (router.state.location.pathname === PAGE_PATH) return;
      const words = intlRef.current;
      const content = describe(row, words);
      if (content === null) return;
      const destination = content.destination;
      cue("ready");
      toast({
        id: `notification:${row.id}`,
        title: content.title,
        description: content.body,
        action: {
          label: words.formatMessage({
            id: destination === null ? "notifications.toast.see" : "notifications.toast.open",
          }),
          onAction: () =>
            void router.navigate(destination === null ? { to: PAGE_PATH } : linkTo(destination)),
        },
      });
    };

    const stream = client.stream({
      path: EVENTS_PATH,
      onEvent: ({ event, data }) => {
        // Council's stages travel on this stream too; they are not this module's (§7).
        if (event !== "notification") return;
        let payload: unknown;
        try {
          payload = JSON.parse(data);
        } catch {
          log.warn("A notification event was not JSON");
          return;
        }
        const parsed = notificationEventSchema.safeParse(payload);
        if (!parsed.success) {
          log.warn("A notification event was not in the expected shape");
          return;
        }
        arrived(parsed.data.id).catch((error: unknown) => {
          // A failed read leaves the cached list as it was; the next arrival or visit reads it again.
          log.info("Could not read the notifications after an arrival", { error });
        });
      },
    });
    return () => stream.close();
  }, [loaded, client, queryClient, router]);

  return null;
}
