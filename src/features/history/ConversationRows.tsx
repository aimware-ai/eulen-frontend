import { useVirtualizer } from "@tanstack/react-virtual";
import type { ReactNode } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Spinner } from "../../components/spinner/Spinner";
import { isPlainClick } from "../../lib/layout/click";
import type { TextSpan } from "./api";

/** Rows drawn beyond the visible ones, so Tab and the arrow keys reach the next ones in place. */
const OVERSCAN = 8;
/** A row's height before it is measured: a title and a line under it, and their padding. */
const ESTIMATE = 76;
/** How close to the end of what is loaded the next page is asked for. */
const LOAD_AHEAD = 10;

/** One conversation as these pages list it. */
export interface ConversationRow {
  id: string;
  /** Where opening it goes: the thread, or the branch holding the message that matched. */
  href: string;
  /** Opens it in place, through the router. */
  open: () => void;
  title: string | null;
  titleHighlights?: readonly TextSpan[];
  archived: boolean;
  lastActiveAt: Date;
  /** A line of the message that matched a search, with where the words are. */
  excerpt?:
    | {
        text: string;
        highlights: readonly TextSpan[];
        truncatedStart: boolean;
        truncatedEnd: boolean;
      }
    | undefined;
  /** An action at the row's end (Bring back), never inside its link. */
  action?: ReactNode;
}

/**
 * Text with the runs a search matched marked (`<mark>`): weight and a fill carry it, not color alone,
 * and forced colors draw the system's own Mark colors. `spans` are UTF-16 offsets, a string's own.
 */
export function Highlighted({ text, spans }: { text: string; spans: readonly TextSpan[] }) {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const span of spans) {
    const start = Math.max(at, Math.min(span.start, text.length));
    const end = Math.min(span.end, text.length);
    if (end <= start) continue;
    if (start > at) parts.push(text.slice(at, start));
    parts.push(
      <mark key={start} className="eulen-history-mark">
        {text.slice(start, end)}
      </mark>,
    );
    at = end;
  }
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts}</>;
}

export interface ConversationRowsProps {
  rows: readonly ConversationRow[];
  /** The list's accessible name. */
  label: string;
  /**
   * The page that scrolls: the list draws only the rows in and near its view. The element itself, not a
   * ref: the page is an ancestor, whose ref is attached after this list's layout effects run, so a list
   * drawn in the same commit as its page (a revisit answered from the cache) would find no page and
   * draw no row.
   */
  scroller: HTMLElement | null;
  hasMore: boolean;
  loadingMore: boolean;
  moreFailed: boolean;
  onLoadMore: () => void;
}

/**
 * Conversations found or archived (20-chat.md §15): a list of links, most recently active first, drawn
 * only near the view as the page scrolls (FRONTEND_TECH_STACK.md §3.7), as the Library's list is. Each
 * row is its title (marked where a search matched it), "Archived" where it is, when it was last active,
 * and the line of the message that matched; an action sits beside the link, never inside it.
 */
export function ConversationRows({
  rows,
  label,
  scroller,
  hasMore,
  loadingMore,
  moreFailed,
  onLoadMore,
}: ConversationRowsProps) {
  const intl = useIntl();
  const list = useRef<HTMLUListElement>(null);
  const [margin, setMargin] = useState(0);

  useLayoutEffect(() => {
    const element = list.current;
    const page = scroller;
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
    count: rows.length,
    getScrollElement: () => scroller,
    estimateSize: () => ESTIMATE,
    getItemKey: (index) => rows[index]?.id ?? String(index),
    overscan: OVERSCAN,
    scrollMargin: margin,
  });
  const drawn = virtualizer.getVirtualItems();
  const last = drawn.at(-1)?.index ?? -1;

  useEffect(() => {
    if (hasMore && !loadingMore && !moreFailed && last >= rows.length - LOAD_AHEAD) onLoadMore();
  }, [hasMore, loadingMore, moreFailed, last, rows.length, onLoadMore]);

  const dateOf = (at: Date) =>
    intl.formatDate(at, {
      day: "numeric",
      month: "short",
      ...(at.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }),
    });

  return (
    <>
      <ul
        ref={list}
        className="eulen-history-list"
        aria-label={label}
        style={{ blockSize: `${virtualizer.getTotalSize()}px` }}
      >
        {drawn.map((virtual) => {
          const row = rows[virtual.index];
          if (row === undefined) return null;
          return (
            <li
              key={virtual.key}
              ref={virtualizer.measureElement}
              data-index={virtual.index}
              aria-setsize={hasMore ? -1 : rows.length}
              aria-posinset={virtual.index + 1}
              className="eulen-history-row"
              style={{
                transform: `translateY(${virtual.start - virtualizer.options.scrollMargin}px)`,
              }}
            >
              <a
                href={row.href}
                className="eulen-history-link"
                onClick={(event) => {
                  // A plain click opens it in place; another (a new tab, a modifier) keeps the link's.
                  if (!isPlainClick(event)) return;
                  event.preventDefault();
                  row.open();
                }}
              >
                <span
                  className="eulen-history-title"
                  dir="auto"
                  data-untitled={row.title === null ? "" : undefined}
                >
                  {row.title === null ? (
                    intl.formatMessage({ id: "threadList.untitled" })
                  ) : (
                    <Highlighted text={row.title} spans={row.titleHighlights ?? []} />
                  )}
                </span>
                <span className="eulen-history-details">
                  {row.archived ? (
                    <span className="eulen-history-badge">
                      {intl.formatMessage({ id: "history.archived.badge" })}
                    </span>
                  ) : null}
                  <span>
                    {intl.formatMessage(
                      { id: "history.lastActive" },
                      { date: dateOf(row.lastActiveAt) },
                    )}
                  </span>
                </span>
                {row.excerpt === undefined ? null : (
                  <span
                    className="eulen-history-excerpt"
                    dir="auto"
                    data-truncated-start={row.excerpt.truncatedStart ? "" : undefined}
                    data-truncated-end={row.excerpt.truncatedEnd ? "" : undefined}
                  >
                    <Highlighted text={row.excerpt.text} spans={row.excerpt.highlights} />
                  </span>
                )}
              </a>
              {row.action === undefined ? null : (
                <span className="eulen-history-action">{row.action}</span>
              )}
            </li>
          );
        })}
      </ul>
      {loadingMore ? (
        <output className="eulen-history-more">
          <Spinner />
          {intl.formatMessage({ id: "history.loadingMore" })}
        </output>
      ) : null}
      {moreFailed ? (
        <div className="eulen-history-more" role="alert">
          <span>{intl.formatMessage({ id: "history.moreFailed" })}</span>
          <Button variant="outline" size="sm" onClick={onLoadMore}>
            {intl.formatMessage({ id: "history.tryAgain" })}
          </Button>
        </div>
      ) : null}
    </>
  );
}
