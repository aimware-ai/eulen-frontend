import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  CalendarCheck,
  CalendarDays,
  Clock as ClockIcon,
  CreditCard,
  Gauge,
  ListChecks,
  MessagesSquare,
  SlidersHorizontal,
} from "lucide-react";
import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Badge } from "../../components/badge";
import { Button, ButtonLink } from "../../components/button";
import { Placeholder } from "../../components/placeholder";
import { Spinner } from "../../components/spinner/Spinner";
import { StateMessage } from "../../components/state-message";
import { ApiError } from "../../lib/api";
import { isPlainClick } from "../../lib/layout/click";
import { logger } from "../../lib/log/log";
import { useOnline } from "../../lib/network/online";
import { useRouterAnchor } from "../chat/anchor";
import { useMe } from "../preferences/usePreferences";
import type { AppNotification } from "./api";
import { describe, hrefOf, linkTo, type NotificationContent } from "./content";
import type { MessageId } from "./messages";
import { NotificationsI18n } from "./NotificationsI18n";
import { flatten, useNotifications } from "./queries";
import { keepFirstPage, useMarkRead, usePageVisible } from "./read";
import "./notifications.css";

const log = logger("notifications");

/** Rows drawn beyond the visible ones, so Tab reaches the next ones in place. */
const OVERSCAN = 8;
/** A row's height before it is measured: a title, two lines and the time. */
const ESTIMATE = 96;
/** How close to the end of what is loaded the next page is asked for. */
const LOAD_AHEAD = 10;

function useT(): (id: MessageId, values?: Record<string, string | number>) => string {
  const intl = useIntl();
  return (id, values) => intl.formatMessage({ id }, values);
}

/** A notification as the list draws it: its row and its words. */
interface Entry {
  notification: AppNotification;
  content: NotificationContent;
}

/** The decorative icon for a category. */
function CategoryIcon({ category }: { category: string }) {
  switch (category) {
    case "agent_task_result":
      return <ListChecks strokeWidth={2} />;
    case "council_ready":
      return <MessagesSquare strokeWidth={2} />;
    case "weekly_recap":
      return <CalendarDays strokeWidth={2} />;
    case "streak_milestone":
      return <CalendarCheck strokeWidth={2} />;
    case "study_reminder":
      return <ClockIcon strokeWidth={2} />;
    case "usage_window":
      return <Gauge strokeWidth={2} />;
    default:
      return <CreditCard strokeWidth={2} />;
  }
}

/** The page's present: when it opened, in the student's time zone (the device's where none is saved). */
interface Clock {
  now: Date;
  timeZone: string | undefined;
}

/** When it arrived: the time today, the day and time this year, the full date before (N9). */
function When({ at, clock }: { at: string; clock: Clock }) {
  const intl = useIntl();
  const moment = new Date(at);
  const { now, timeZone } = clock;
  const zone = timeZone === undefined ? {} : { timeZone };
  const day = (date: Date) =>
    intl.formatDate(date, { year: "numeric", month: "numeric", day: "numeric", ...zone });
  const sameDay = day(moment) === day(now);
  const sameYear =
    intl.formatDate(moment, { year: "numeric", ...zone }) ===
    intl.formatDate(now, { year: "numeric", ...zone });
  const text = sameDay
    ? intl.formatTime(moment, { hour: "numeric", minute: "2-digit", ...zone })
    : intl.formatDate(moment, {
        month: "short",
        day: "numeric",
        ...(sameYear ? {} : { year: "numeric" }),
        hour: "numeric",
        minute: "2-digit",
        ...zone,
      });
  return (
    <time className="eulen-notification-time" dateTime={at}>
      {text}
    </time>
  );
}

function Row({ entry, isNew, clock }: { entry: Entry; isNew: boolean; clock: Clock }) {
  const t = useT();
  const navigate = useNavigate();
  const { notification, content } = entry;
  const words = (
    <>
      <span className="eulen-notification-heading">
        <span className="eulen-notification-title" dir="auto">
          {content.title}
        </span>
        {isNew ? (
          <Badge variant="info" size="sm">
            {t("notifications.new")}
          </Badge>
        ) : null}
      </span>
      <span className="eulen-notification-body" dir="auto">
        {content.body}
      </span>
      <When at={notification.created_at} clock={clock} />
    </>
  );
  const destination = content.destination;
  return (
    <>
      <span className="eulen-notification-icon" aria-hidden="true">
        <CategoryIcon category={notification.category} />
      </span>
      {destination === null ? (
        <span className="eulen-notification-words">{words}</span>
      ) : (
        <a
          href={hrefOf(destination)}
          className="eulen-notification-words eulen-notification-link"
          onClick={(event) => {
            // A plain click opens it in place; another (a new tab, a modifier) keeps the link's.
            if (!isPlainClick(event)) return;
            event.preventDefault();
            void navigate(linkTo(destination));
          }}
        >
          {words}
        </a>
      )}
    </>
  );
}

function NotificationList({
  entries,
  fresh,
  scroller,
  hasMore,
  loadingMore,
  moreFailed,
  onLoadMore,
  clock,
}: {
  entries: readonly Entry[];
  fresh: ReadonlySet<string>;
  scroller: RefObject<HTMLElement | null>;
  hasMore: boolean;
  loadingMore: boolean;
  moreFailed: boolean;
  onLoadMore: () => void;
  clock: Clock;
}) {
  const t = useT();
  const list = useRef<HTMLUListElement>(null);
  // Where the list starts inside the page that scrolls, so the rows' places count from there.
  const [margin, setMargin] = useState(0);

  useLayoutEffect(() => {
    const element = list.current;
    const page = scroller.current;
    if (element === null || page === null) return undefined;
    const measure = () =>
      setMargin(
        element.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop,
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(page);
    if (element.parentElement !== null) observer.observe(element.parentElement);
    return () => observer.disconnect();
  }, [scroller]);

  // TanStack Virtual's hook returns functions that cannot be memoized safely, which React Compiler
  // skips rather than miscompiles.
  // oxlint-disable-next-line react/incompatible-library, react-compiler/incompatible-library
  const virtualizer = useVirtualizer<HTMLElement, HTMLLIElement>({
    count: entries.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ESTIMATE,
    getItemKey: (index) => entries[index]?.notification.id ?? String(index),
    overscan: OVERSCAN,
    scrollMargin: margin,
  });
  const rows = virtualizer.getVirtualItems();
  const last = rows.at(-1)?.index ?? -1;

  useEffect(() => {
    if (hasMore && !loadingMore && !moreFailed && last >= entries.length - LOAD_AHEAD) onLoadMore();
  }, [hasMore, loadingMore, moreFailed, last, entries.length, onLoadMore]);

  return (
    <>
      <ul
        ref={list}
        className="eulen-notification-list"
        aria-label={t("notifications.list.label")}
        style={{ blockSize: `${virtualizer.getTotalSize()}px` }}
      >
        {rows.map((row) => {
          const entry = entries[row.index];
          if (entry === undefined) return null;
          const isNew = fresh.has(entry.notification.id);
          return (
            <li
              key={row.key}
              ref={virtualizer.measureElement}
              data-index={row.index}
              data-new={isNew ? "" : undefined}
              aria-setsize={hasMore ? -1 : entries.length}
              aria-posinset={row.index + 1}
              className="eulen-notification-row"
              style={{ transform: `translateY(${row.start - virtualizer.options.scrollMargin}px)` }}
            >
              <Row entry={entry} isNew={isNew} clock={clock} />
            </li>
          );
        })}
      </ul>
      {loadingMore ? (
        <output className="eulen-notification-more">
          <Spinner />
          {t("notifications.loadingMore")}
        </output>
      ) : null}
      {moreFailed ? (
        <div className="eulen-notification-more" role="alert">
          <span>{t("notifications.moreFailed")}</span>
          <Button variant="outline" size="sm" onClick={onLoadMore}>
            {t("notifications.tryAgain")}
          </Button>
        </div>
      ) : null}
    </>
  );
}

/** The notifications this app can say, each with its words; the others are logged once and left out (N5). */
function useEntries(rows: readonly AppNotification[]): Entry[] {
  const intl = useIntl();
  const entries: Entry[] = [];
  for (const notification of rows) {
    const content = describe(notification, intl);
    if (content === null) continue;
    entries.push({ notification, content });
  }
  const skipped = rows.length - entries.length;
  useEffect(() => {
    if (skipped > 0) log.warn("Left out {skipped} notifications this app cannot read", { skipped });
  }, [skipped]);
  return entries;
}

function Notifications() {
  const t = useT();
  const renderLink = useRouterAnchor();
  const online = useOnline();
  const visible = usePageVisible();
  const scroller = useRef<HTMLDivElement>(null);
  const query = useNotifications();
  const timeZone = useMe().data?.timezone ?? undefined;
  // The page's present, read once when it opens: "today" stays the day the student opened it.
  const [now] = useState(() => new Date());
  const rows = flatten(query.data);
  const entries = useEntries(rows);
  const markRead = useMarkRead();

  // The instants the backend wrote when this visit marked rows read: a row read at one of them was new
  // to this visit, on a page already drawn or one still to load (N2).
  const [stamps, setStamps] = useState<ReadonlySet<number>>(() => new Set());
  // The rows that were new when this visit first showed them keep their "New" badge for the visit,
  // after they are marked read (N2).
  const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set());
  const unseen = rows.filter(
    (row) => !fresh.has(row.id) && (row.read_at === null || stamps.has(Date.parse(row.read_at))),
  );
  if (unseen.length > 0) setFresh(new Set([...fresh, ...unseen.map((row) => row.id)]));

  // An arrival while the page is open is said once, politely (§7): the newest row changed after the
  // first load, to one that is new. Counted, so a second arrival with the same words is said again.
  const [newestShown, setNewestShown] = useState<string | null | undefined>(undefined);
  const [arrival, setArrival] = useState({ text: "", count: 0 });
  const newest = entries[0];
  if (query.data !== undefined && (newest?.notification.id ?? null) !== newestShown) {
    setNewestShown(newest?.notification.id ?? null);
    if (newestShown !== undefined && newest !== undefined && newest.notification.read_at === null) {
      setArrival({
        text: t("notifications.arrived", { title: newest.content.title }),
        count: arrival.count + 1,
      });
    }
  }

  // Seen is read (N2): once the list is on screen, in a visible tab and online, everything up to the
  // newest row is marked read in one request; again whenever a newer unread one is drawn. Each newest
  // row is tried once while the tab stays visible and online: a refusal is not repeated until the tab
  // returns or the connection does, and otherwise waits for the next visit (§8).
  const newestRow = rows[0];
  const unreadShown = rows.some((row) => row.read_at === null);
  const attempted = useRef<string | null>(null);
  const { mutate } = markRead;
  useEffect(() => {
    if (!visible || !online) {
      attempted.current = null;
      return;
    }
    if (newestRow === undefined || !unreadShown || attempted.current === newestRow.id) return;
    attempted.current = newestRow.id;
    mutate(newestRow, {
      onSuccess: ({ read_at: at }) => {
        if (at !== null) setStamps((all) => new Set([...all, Date.parse(at)]));
      },
    });
  }, [newestRow, unreadShown, visible, online, mutate]);

  // Leaving the page keeps only its first page in the cache: a long scroll would
  // otherwise be read again whole on every arrival and every return to the tab.
  const queryClient = useQueryClient();
  useEffect(() => () => keepFirstPage(queryClient), [queryClient]);

  // Rows came that this app cannot say (N5) and more follow: there is nothing to draw yet, so the page
  // reads on until a page has something to draw or there are no more, and is never left blank meanwhile.
  // Decided from the query as it stands after every render, as the list's own loading is, and not from
  // what changed: a write from elsewhere (rows marked read) can wipe a failure behind this page's back,
  // and reading on must then be asked for again rather than forgotten.
  const readingOn = entries.length === 0 && query.hasNextPage;
  const stalled = readingOn && query.isFetchNextPageError;
  const { fetchNextPage, isFetchingNextPage } = query;
  useEffect(() => {
    if (readingOn && !stalled && !isFetchingNextPage) void fetchNextPage();
  });

  const reference = query.error instanceof ApiError ? query.error.correlationId : null;
  const loading = query.isPending || (readingOn && !stalled);
  const failed = (query.isError && query.data === undefined) || stalled;
  // The page's own empty view, drawn as every other's is (17-character.md §9), with the one thing the
  // student can do with nothing yet: choose what reaches them.
  const empty = !loading && !failed && entries.length === 0;
  let body;
  if (loading) {
    body = <Placeholder variant="rows" count={6} />;
  } else if (failed) {
    body = (
      <StateMessage
        tone="failure"
        title={t("notifications.failed.title")}
        reference={reference}
        action={
          <Button
            variant="outline"
            // Reading on keeps its failure until it ends, so the button says it is under way.
            loading={isFetchingNextPage}
            onClick={() => void (stalled ? fetchNextPage() : query.refetch())}
          >
            {t("notifications.tryAgain")}
          </Button>
        }
      />
    );
  } else if (empty) {
    body = (
      <StateMessage
        tone="empty"
        character="idle"
        title={t("notifications.empty.title")}
        description={t("notifications.empty.body")}
        action={
          <ButtonLink
            href="/settings#notifications"
            render={renderLink}
            variant="outline"
            leadingIcon={<SlidersHorizontal strokeWidth={2} />}
          >
            {t("notifications.settings")}
          </ButtonLink>
        }
      />
    );
  } else {
    body = (
      <NotificationList
        entries={entries}
        fresh={fresh}
        scroller={scroller}
        hasMore={query.hasNextPage}
        loadingMore={query.isFetchingNextPage}
        moreFailed={query.isFetchNextPageError}
        onLoadMore={() => void query.fetchNextPage()}
        clock={{ now, timeZone }}
      />
    );
  }

  return (
    <div ref={scroller} className="eulen-settings-page eulen-notifications-page">
      <div className="eulen-notifications-column">
        {empty ? null : (
          <div className="eulen-notifications-toolbar">
            <ButtonLink
              href="/settings#notifications"
              render={renderLink}
              variant="ghost"
              size="sm"
              leadingIcon={<SlidersHorizontal strokeWidth={2} />}
            >
              {t("notifications.settings")}
            </ButtonLink>
          </div>
        )}
        {online ? null : (
          <output className="eulen-notifications-offline">{t("notifications.offline")}</output>
        )}
        {body}
        <output className="eulen-visually-hidden" aria-live="polite">
          <span key={arrival.count}>{arrival.text}</span>
        </output>
      </div>
    </div>
  );
}

/** `/notifications` (27-notifications.md §3): the student's notifications, newest first. */
export function NotificationsScreen() {
  return (
    <NotificationsI18n>
      <Notifications />
    </NotificationsI18n>
  );
}
