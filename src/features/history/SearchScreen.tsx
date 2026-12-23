import { useNavigate, useSearch } from "@tanstack/react-router";
import { Archive, Search } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Banner } from "../../components/banner";
import { Button, LinkButton } from "../../components/button";
import { Input } from "../../components/input";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { ThreadMenu } from "../../components/thread-list";
import { ApiError } from "../../lib/api";
import { useOnline } from "../../lib/network/online";
import { useRouterAnchor } from "../chat/anchor";
import { useSearchShortcut } from "../chat/shortcut";
import { useThreadActions, useThreadHandOffs } from "../chat/threadActions";
import { useRole } from "../preferences/last-role";
import { MAX_SEARCH_LENGTH, MAX_SEARCH_WORDS, type ThreadSearchResult } from "./api";
import { type ConversationRow, ConversationRows } from "./ConversationRows";
import { HistoryI18n } from "./HistoryI18n";
import { OtherResults, useOtherResults } from "./OtherResults";
import type { HistorySearch } from "./search";
import { useThreadSearch } from "./queries";
import "./history.css";

/** How long typing rests before the search is asked for, as the Library's does (26-library.md §5). */
const SEARCH_DELAY_MS = 300;

/** The distinct words of a search, as the backend counts them closely enough to refuse more first. */
function wordCount(q: string): number {
  return new Set(
    q
      .toLocaleLowerCase()
      .split(/\s+/u)
      .filter((word) => word !== ""),
  ).size;
}

function SearchPage() {
  const intl = useIntl();
  const navigate = useNavigate();
  const renderLink = useRouterAnchor();
  const online = useOnline();
  const search: HistorySearch = useSearch({ from: "/_app/search" });
  const q = search.q ?? "";
  const tooMany = wordCount(q) > MAX_SEARCH_WORDS;
  const results = useThreadSearch(tooMany ? "" : q);
  const role = useRole();
  const others = useOtherResults(tooMany ? "" : q);
  const otherCount = others.reduce((sum, kind) => sum + kind.hits.length, 0);
  const othersPending = others.some((kind) => kind.pending);
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState(q);
  /** The words this page last put into the address: their arrival is not a change to follow. */
  const [sent, setSent] = useState(q);

  // The field takes focus as the page opens: searching is the one thing this page is for.
  useEffect(() => field.current?.focus(), []);
  // Asked for again from here, the words already typed are taken up, to change or replace.
  useSearchShortcut(() => field.current?.select());

  // Typing rests, then the search goes into the address (replaced, so Back leaves the page).
  useEffect(() => {
    const next = typed.trim();
    if (next === q) return undefined;
    const timer = setTimeout(() => {
      setSent(next);
      void navigate({
        to: "/search",
        search: next === "" ? {} : { q: next },
        replace: true,
      });
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [typed, q, navigate]);

  // The address changed some other way (Back, a link): the field follows it, during this render. The
  // words this page sent arriving are not followed, so a key typed meanwhile is never undone.
  const [followed, setFollowed] = useState(q);
  if (followed !== q) {
    setFollowed(q);
    if (q !== sent && q !== typed.trim()) setTyped(q);
  }

  const found: ThreadSearchResult[] = useMemo(() => {
    const seen = new Set<string>();
    const all: ThreadSearchResult[] = [];
    for (const page of results.data?.pages ?? []) {
      for (const result of page.results) {
        if (seen.has(result.thread.id)) continue;
        seen.add(result.thread.id);
        all.push(result);
      }
    }
    return all;
  }, [results.data]);

  const { archiveThread, bringBack } = useThreadActions(null);
  const { makeTask } = useThreadHandOffs();
  /** Threads being brought back: each button waits until the backend has it. */
  const [bringing, setBringing] = useState<ReadonlySet<string>>(new Set());
  // The thread whose control was used. Archiving or bringing back changes the control at the row's end
  // (a menu for a live thread, Bring back for an archived one) once the search is read again, and the
  // one that held focus leaves the page: focus is handed to the row's link in the commit that takes it
  // away, and only while it has nowhere to be, so a student who has moved on is not pulled back.
  const [acted, setActed] = useState<string | null>(null);
  // Checked again on every commit that can change a row's control: the hand-over itself and each new
  // answer to the search.
  useLayoutEffect(() => {
    if (acted === null || found.length === 0) return;
    const link = scroller?.querySelector<HTMLElement>(
      `a[href^="/chat/${encodeURIComponent(acted)}"]`,
    );
    const active = document.activeElement;
    if (link?.isConnected === true && (active === null || active === document.body)) link.focus();
  }, [acted, found, scroller]);
  // The student's next key or press is their own move: from then on nothing is handed over.
  useEffect(() => {
    if (acted === null) return undefined;
    const drop = () => setActed(null);
    document.addEventListener("pointerdown", drop, true);
    document.addEventListener("keydown", drop, true);
    return () => {
      document.removeEventListener("pointerdown", drop, true);
      document.removeEventListener("keydown", drop, true);
    };
  }, [acted]);

  const bring = (threadId: string) => {
    setActed(threadId);
    setBringing((all) => new Set(all).add(threadId));
    void bringBack(threadId).then(() =>
      setBringing((all) => {
        const next = new Set(all);
        next.delete(threadId);
        return next;
      }),
    );
  };

  // Every thread a search finds is the student's own (`GET /v1/threads/search`), so each may be
  // archived, brought back, or handed to a task where the plan has tasks.
  const rows: ConversationRow[] = found.map((result) => {
    const { thread } = result;
    const title = thread.title ?? intl.formatMessage({ id: "threadList.untitled" });
    return {
      ...rowOf(result, navigate),
      action:
        thread.archived_at === null ? (
          <ThreadMenu
            title={title}
            size="sm"
            onArchive={() => {
              setActed(thread.id);
              archiveThread(thread.id);
            }}
            onMakeTask={makeTask === undefined ? undefined : () => makeTask(thread.id)}
          />
        ) : (
          <Button
            variant="outline"
            size="sm"
            aria-label={intl.formatMessage({ id: "history.archived.bringBack.label" }, { title })}
            loading={bringing.has(thread.id)}
            onClick={() => bring(thread.id)}
          >
            {intl.formatMessage({ id: "history.archived.bringBack" })}
          </Button>
        ),
    };
  });

  const refused =
    tooMany ||
    (results.error instanceof ApiError &&
      results.error.status === 422 &&
      results.data === undefined);
  const settled =
    q !== "" &&
    !refused &&
    !results.isPending &&
    !results.isFetching &&
    !results.hasNextPage &&
    others.every((kind) => !kind.pending && !kind.isError && !kind.hasMore);

  let body;
  if (q === "") {
    body = (
      <StateMessage
        tone="empty"
        character="idle"
        headingLevel={2}
        title={intl.formatMessage({ id: "history.search.idle.title" })}
        description={intl.formatMessage({
          id:
            role === "researcher"
              ? "history.search.idle.body.noCourses"
              : "history.search.idle.body",
        })}
      />
    );
  } else if (refused) {
    body = (
      <p className="eulen-history-note" role="alert">
        {intl.formatMessage({ id: "history.search.tooMany" }, { max: MAX_SEARCH_WORDS })}
      </p>
    );
  } else if (results.isPending) {
    body = <Placeholder variant="rows" count={5} />;
  } else if (results.isError && results.data === undefined) {
    body = (
      <StateMessage
        tone="failure"
        headingLevel={2}
        title={intl.formatMessage({ id: "history.search.failed" })}
        reference={results.error instanceof ApiError ? results.error.correlationId : null}
        action={
          <Button variant="outline" onClick={() => void results.refetch()}>
            {intl.formatMessage({ id: "history.tryAgain" })}
          </Button>
        }
      />
    );
  } else if (rows.length === 0 && (othersPending || others.some((kind) => kind.isError))) {
    body = othersPending ? <Placeholder variant="rows" count={5} /> : null;
  } else if (rows.length === 0 && otherCount > 0) {
    body = null;
  } else if (rows.length === 0) {
    body = (
      <StateMessage
        tone="empty"
        character="idle"
        headingLevel={2}
        title={intl.formatMessage({ id: "history.search.none.title" })}
        description={intl.formatMessage({ id: "history.search.none.body" })}
      />
    );
  } else {
    // In the column itself: the list measures where it starts from the box around it, which has to be
    // the one that grows as the groups above it arrive.
    body = (
      <>
        <h2 className="eulen-history-heading">
          {intl.formatMessage({ id: "history.search.conversations" })}
        </h2>
        <ConversationRows
          rows={rows}
          label={intl.formatMessage({ id: "history.search.results" })}
          scroller={scroller}
          hasMore={results.hasNextPage}
          loadingMore={results.isFetchingNextPage}
          moreFailed={results.isFetchNextPageError}
          onLoadMore={() => void results.fetchNextPage()}
        />
      </>
    );
  }

  return (
    <div ref={setScroller} className="eulen-settings-page eulen-history-page">
      <div className="eulen-history-column">
        <div className="eulen-history-toolbar">
          <Input
            ref={field}
            type="search"
            className="eulen-history-search"
            aria-label={intl.formatMessage({ id: "history.search.label" })}
            placeholder={intl.formatMessage({ id: "history.search.label" })}
            leadingIcon={<Search strokeWidth={2} />}
            value={typed}
            maxLength={MAX_SEARCH_LENGTH}
            onValueChange={setTyped}
            dir="auto"
            onKeyDown={(event) => {
              if (event.key === "Escape" && typed !== "") {
                event.preventDefault();
                setTyped("");
              }
            }}
          />
          <LinkButton
            href="/archived"
            render={renderLink}
            variant="secondary"
            size="sm"
            leadingIcon={<Archive strokeWidth={2} />}
          >
            {intl.formatMessage({ id: "history.search.archivedLink" })}
          </LinkButton>
        </div>

        {online ? null : (
          <Banner tone="warning">{intl.formatMessage({ id: "history.search.offline" })}</Banner>
        )}

        {/* Always there, so a change of its words is heard; it speaks once a search settles on its whole
            answer (a count of only the loaded pages would claim what it has not seen). */}
        <output className="eulen-visually-hidden">
          {settled && !results.isError
            ? otherCount === 0
              ? intl.formatMessage({ id: "history.search.count" }, { count: rows.length })
              : intl.formatMessage(
                  { id: "history.search.total" },
                  { count: rows.length + otherCount },
                )
            : null}
        </output>

        {q === "" || refused ? null : <OtherResults q={q} results={others} />}
        {body}
      </div>
    </div>
  );
}

/** A search result as a row: the thread, or the branch through the message that matched. */
function rowOf(
  result: ThreadSearchResult,
  navigate: ReturnType<typeof useNavigate>,
): ConversationRow {
  const { thread, message } = result;
  const threadId = thread.id;
  const branch = message?.message_id;
  const href =
    `/chat/${encodeURIComponent(threadId)}` +
    (branch === undefined
      ? ""
      : `?branch=${encodeURIComponent(branch)}&at=${encodeURIComponent(branch)}`);
  return {
    id: threadId,
    href,
    open: () =>
      void navigate({
        to: "/chat/$threadId",
        params: { threadId },
        search: branch === undefined ? {} : { branch, at: branch },
      }),
    title: thread.title,
    titleHighlights: result.title_highlights,
    archived: thread.archived_at !== null,
    lastActiveAt: new Date(thread.last_activity_at),
    excerpt:
      message === null
        ? undefined
        : {
            text: message.excerpt,
            highlights: message.highlights,
            truncatedStart: message.truncated_start,
            truncatedEnd: message.truncated_end,
          },
  };
}

/**
 * Searching everything the student has (20-chat.md §15): one field. Courses, and what the Library, Writer and the card
 * sets hold comes first, each a short list; then their own threads, found by title or by what was said
 * in them, archived ones included, most recently active first; each opens at the branch
 * holding the message that matched, and carries its actions at the row's end: a menu to archive it or
 * hand it to a task, or Bring back for one already archived.
 */
export function SearchScreen() {
  return (
    <HistoryI18n>
      <SearchPage />
    </HistoryI18n>
  );
}
