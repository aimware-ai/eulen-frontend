import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useRef } from "react";
import { createIntl, createIntlCache, useIntl } from "react-intl";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { publishAccountEvent } from "../../lib/api/account-events";
import { useLocale } from "../../lib/i18n/preference";
import { logger } from "../../lib/log/log";
import { cue } from "../../lib/sound/sound";
import { DASHBOARD_KEY } from "../dashboard/keys";
import { EVENTS_PATH, notificationEventSchema } from "./api";
import { describe, linkTo, newsSince } from "./content";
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
export const PAGE_PATH = "/notifications";

/**
 * The account's notification stream, live (27-notifications.md §7): one per signed-in tab, kept open by
 * the shared SSE client and resumed with `Last-Event-ID`. Each arrival refreshes the list and the count;
 * each notification that is news to this tab is said once, as a toast (the `ready` cue once for them
 * all), unless the student is on the page or the tab is hidden. What is news is measured against the
 * newest notification the tab knew before it followed (`newsSince`): the stream hands a connecting tab
 * what it already holds, and that is not news. Loaded after the first screen (`NotificationsSlot`), so
 * none of it is in the first route's script.
 */
export function NotificationsStream() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const router = useRouter();
  const appIntl = useIntl();
  const locale = useLocale();
  const list = useNotifications();
  // The newest notification this tab knew: `undefined` until the list has been read once.
  const known = useRef<string | null | undefined>(undefined);
  const firstRead =
    list.data === undefined ? undefined : (flatten(list.data)[0]?.created_at ?? null);
  useEffect(() => {
    if (known.current === undefined && firstRead !== undefined) known.current = firstRead;
  }, [firstRead]);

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
    const arrived = async () => {
      // A task's finding, the week's recap or a streak changes the Dashboard (33-dashboard.md §5).
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_KEY });
      await refreshNotifications(queryClient);
      const rows = flatten(queryClient.getQueryData<NotificationPages>(NOTIFICATIONS_KEY));
      if (known.current === undefined) {
        // The list could not be read before this arrival: what is news cannot be told apart from
        // what the stream replays, so this read becomes the baseline and nothing is said.
        known.current = rows[0]?.created_at ?? null;
        return;
      }
      const news = newsSince(rows, known.current);
      const latest = news.at(-1);
      if (latest === undefined) return;
      known.current = latest.created_at;
      if (document.visibilityState !== "visible") return;
      if (router.state.location.pathname === PAGE_PATH) return;
      const words = intlRef.current;
      let said = false;
      for (const row of news) {
        const content = describe(row, words);
        if (content === null) continue;
        const destination = content.destination;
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
        said = true;
      }
      // One sound for the moment, however many arrived together (15-sound.md §5).
      if (said) cue("ready");
    };

    const stream = client.stream({
      path: EVENTS_PATH,
      onEvent: ({ event, data }) => {
        // Council's stages travel on this stream too: handed to whoever listens for them (28 §7.3).
        if (event !== "notification") {
          publishAccountEvent({ event, data });
          return;
        }
        let payload: unknown;
        try {
          payload = JSON.parse(data);
        } catch {
          log.warn("A notification event was not JSON");
          return;
        }
        if (!notificationEventSchema.safeParse(payload).success) {
          log.warn("A notification event was not in the expected shape");
          return;
        }
        arrived().catch((error: unknown) => {
          // A failed read leaves the cached list as it was; the next arrival or visit reads it again.
          log.info("Could not read the notifications after an arrival", { error });
        });
      },
    });
    return () => stream.close();
  }, [client, queryClient, router]);

  return null;
}
