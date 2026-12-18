import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useIntl } from "react-intl";
import { Banner } from "../../components/banner";
import { Button } from "../../components/button";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { ApiError } from "../../lib/api";
import { useOnline } from "../../lib/network/online";
import { useThreadActions } from "../chat/threadActions";
import type { Thread } from "../conversation";
import { type ConversationRow, ConversationRows } from "./ConversationRows";
import { HistoryI18n } from "./HistoryI18n";
import { useArchivedThreads } from "./queries";
import "./history.css";

function ArchivedPage() {
  const intl = useIntl();
  const navigate = useNavigate();
  const online = useOnline();
  const archived = useArchivedThreads();
  const { bringBack } = useThreadActions(null);
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  /** Threads being brought back: each leaves the list once the backend has it and the list is read. */
  const [bringing, setBringing] = useState<ReadonlySet<string>>(new Set());
  /** Threads brought back here, hidden at once while the list is read again. */
  const [back, setBack] = useState<ReadonlySet<string>>(new Set());

  const threads: Thread[] = useMemo(() => {
    const seen = new Set<string>();
    const all: Thread[] = [];
    for (const page of archived.data?.pages ?? []) {
      for (const thread of page.threads) {
        if (seen.has(thread.id) || back.has(thread.id)) continue;
        seen.add(thread.id);
        all.push(thread);
      }
    }
    return all;
  }, [archived.data, back]);

  const bring = (thread: Thread) => {
    // The row holding focus leaves the list: focus moves to the row that takes its place, or the
    // previous one, never to the page (WCAG 2.4.3), as the thread list does when archiving.
    const row = document.activeElement?.closest<HTMLElement>("[data-index]") ?? null;
    const index = row === null ? -1 : Number(row.dataset["index"]);
    const list = row?.closest("ul") ?? null;
    setBringing((all) => new Set(all).add(thread.id));
    void bringBack(thread.id).then((done) => {
      setBringing((all) => {
        const next = new Set(all);
        next.delete(thread.id);
        return next;
      });
      if (!done) return;
      setBack((all) => new Set(all).add(thread.id));
      if (index < 0) return;
      // Once the row has gone: the row that took its place, else the one before it, else (the list
      // emptied) the page's heading, never the page itself.
      requestAnimationFrame(() => {
        const next =
          list?.querySelector<HTMLElement>(`[data-index="${index}"] a`) ??
          list?.querySelector<HTMLElement>(`[data-index="${index - 1}"] a`) ??
          document.querySelector<HTMLElement>("h1");
        next?.focus();
      });
    });
  };

  const rows: ConversationRow[] = threads.map((thread) => {
    const title = thread.title ?? intl.formatMessage({ id: "threadList.untitled" });
    return {
      id: thread.id,
      href: `/chat/${encodeURIComponent(thread.id)}`,
      open: () => void navigate({ to: "/chat/$threadId", params: { threadId: thread.id } }),
      title: thread.title,
      archived: false,
      lastActiveAt: new Date(thread.last_activity_at),
      // Only its creator archives a thread, and the archive lists only theirs: each may come back.
      action: (
        <Button
          variant="outline"
          size="sm"
          aria-label={intl.formatMessage({ id: "history.archived.bringBack.label" }, { title })}
          loading={bringing.has(thread.id)}
          onClick={() => bring(thread)}
        >
          {intl.formatMessage({ id: "history.archived.bringBack" })}
        </Button>
      ),
    };
  });

  let body;
  if (archived.isPending) {
    body = <Placeholder variant="rows" count={5} />;
  } else if (archived.isError && archived.data === undefined) {
    body = (
      <StateMessage
        tone="failure"
        headingLevel={2}
        title={intl.formatMessage({ id: "history.archived.failed" })}
        reference={archived.error instanceof ApiError ? archived.error.correlationId : null}
        action={
          <Button variant="outline" onClick={() => void archived.refetch()}>
            {intl.formatMessage({ id: "history.tryAgain" })}
          </Button>
        }
      />
    );
  } else if (rows.length === 0) {
    body = (
      <StateMessage
        tone="empty"
        character="idle"
        headingLevel={2}
        title={intl.formatMessage({ id: "history.archived.empty.title" })}
        description={intl.formatMessage({ id: "history.archived.empty.body" })}
      />
    );
  } else {
    body = (
      <ConversationRows
        rows={rows}
        label={intl.formatMessage({ id: "history.archived.list" })}
        scroller={scroller}
        hasMore={archived.hasNextPage}
        loadingMore={archived.isFetchingNextPage}
        moreFailed={archived.isFetchNextPageError}
        onLoadMore={() => void archived.fetchNextPage()}
      />
    );
  }

  return (
    <div ref={setScroller} className="eulen-settings-page eulen-history-page">
      <div className="eulen-history-column">
        {online ? null : (
          <Banner tone="warning">{intl.formatMessage({ id: "history.archived.offline" })}</Banner>
        )}
        {body}
      </div>
    </div>
  );
}

/**
 * The archived conversations (20-chat.md §15): what the student archived, most recently active first,
 * each to open as it is or to bring back to the list.
 */
export function ArchivedScreen() {
  return (
    <HistoryI18n>
      <ArchivedPage />
    </HistoryI18n>
  );
}
