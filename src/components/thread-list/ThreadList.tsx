import { useRender } from "@base-ui/react/use-render";
import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual";
import { Users } from "lucide-react";
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { useTextCut } from "../../lib/layout/cut";
import { isPlainClick } from "../../lib/layout/click";
import { cue, soundInput } from "../../lib/sound/sound";
import { Button } from "../button";
import { ItemHighlight } from "../highlight/ItemHighlight";
import { InlineRename, type InlineRenameEnd } from "../inline-rename";
import { Placeholder } from "../placeholder";
import { Spinner } from "../spinner/Spinner";
import { StateMessage } from "../state-message";
import { Tooltip } from "../tooltip";
import { groupOf, sameYear, type ThreadGroup } from "./groups";
import { ThreadMenu } from "./ThreadMenu";
import "./thread-list.css";

/** One thread as the list shows it, from eulen-backend `ThreadResponse` and the engine's live turns. */
export interface ThreadListItem {
  id: string;
  /** Null until the first turn names it: shown as "Untitled", never as an invented title. */
  title: string | null;
  /** `ThreadResponse.last_activity_at`: decides its group. */
  lastActivityAt: Date;
  /** Shared through a study group (`study_group_id`). */
  shared?: boolean | undefined;
  /** One of its turns is answering now. */
  answering?: boolean | undefined;
  /** The reader created it, so may rename and archive it (`creator_user_id`). */
  canManage?: boolean | undefined;
}

/** `loading` before the first page; `failed` when the first page could not load. */
export type ThreadListStatus = "loading" | "ready" | "failed";

export interface ThreadListProps {
  items: readonly ThreadListItem[];
  status: ThreadListStatus;
  /** The thread on screen, marked `aria-current="page"`. */
  currentId?: string | null | undefined;
  /** The thread's address (`/chat/$threadId`). */
  getHref: (id: string) => string;
  /** Renders your router's link instead of a plain anchor, for client-side navigation. */
  renderLink?: useRender.RenderProp | undefined;
  /** A thread was chosen (after the link's own navigation): the rail's sheet closes on it. */
  onNavigate?: ((id: string) => void) | undefined;
  /** Saves a new title. The screen saves it optimistically and says why if it is refused. */
  onRename: (id: string, title: string) => void;
  /** Archives at once; the screen offers Undo (W6). */
  onArchive: (id: string) => void;
  /** Asks Council about a thread, where the plan has Council (30-council-and-tasks.md §7.1). */
  onAskCouncil?: ((id: string) => void) | undefined;
  /** Sets up a task from a thread, where the plan has tasks. */
  onMakeTask?: ((id: string) => void) | undefined;
  /** More threads exist past the last loaded page. */
  hasMore?: boolean | undefined;
  loadingMore?: boolean | undefined;
  /** Asks for the next page, as the list's end comes into view. */
  onLoadMore?: (() => void) | undefined;
  /** For `failed`: the reference of the failing response and a way to try again. */
  failure?: { reference?: string | null | undefined; onRetry: () => void } | undefined;
  /**
   * A later page could not load: the list says so at its end with Try again, and asks for nothing
   * more on its own until the student does.
   */
  moreFailure?: { onRetry: () => void } | undefined;
  /** The device has no connection: what is loaded stays, and loading more says it can't connect. */
  offline?: boolean | undefined;
  /** Now, for grouping. Default: the time of the render. */
  now?: Date | undefined;
  /** The student's time zone. Default: the browser's. */
  timeZone?: string | undefined;
}

type Entry =
  | { kind: "group"; key: string; group: ThreadGroup }
  | { kind: "thread"; key: string; item: ThreadListItem; thread: number };

const MEASURES = {
  /** Estimated heights before measuring: a row is 44 px, a group label 36 px. */
  row: 44,
  group: 36,
  overscan: 8,
  /** Ask for the next page this many entries before the end. */
  ahead: 6,
} as const;

function entriesOf(
  items: readonly ThreadListItem[],
  now: Date,
  timeZone: string | undefined,
): Entry[] {
  const entries: Entry[] = [];
  let previous: string | null = null;
  items.forEach((item, thread) => {
    const group = groupOf(item.lastActivityAt, now, timeZone);
    if (group.key !== previous) {
      // Keyed by where the group starts as well, so a group that appears twice (threads not yet in
      // order after a live turn moved one) never shares a key.
      entries.push({ kind: "group", key: `group:${group.key}:${thread}`, group });
      previous = group.key;
    }
    entries.push({ kind: "thread", key: item.id, item, thread });
  });
  return entries;
}

function GroupLabel({
  group,
  now,
  timeZone,
}: {
  group: ThreadGroup;
  now: Date;
  timeZone?: string;
}) {
  const intl = useIntl();
  let label: string;
  if (group.month) {
    label = intl.formatDate(group.month, {
      month: "long",
      ...(sameYear(group.month, now, timeZone) ? {} : { year: "numeric" }),
      timeZone: "UTC",
    });
  } else if (group.key === "today" || group.key === "yesterday") {
    label = intl.formatMessage({ id: `threadList.group.${group.key}` });
  } else {
    // "Previous 7 days", "Previous 30 days": a count, so Arabic takes its plural and its digits.
    label = intl.formatMessage(
      { id: "threadList.group.recent" },
      { count: group.key === "week" ? 7 : 30 },
    );
  }
  return (
    <h3 className="eulen-thread-group" dir="auto">
      {label}
    </h3>
  );
}

interface RowProps {
  item: ThreadListItem;
  current: boolean;
  active: boolean;
  renaming: boolean;
  href: string;
  renderLink: useRender.RenderProp | undefined;
  onLinkClick: (event: MouseEvent<HTMLElement>) => void;
  onFocusRow: () => void;
  onStartRename: () => void;
  onEndRename: (title: string | null, end: InlineRenameEnd) => void;
  onArchive: () => void;
  onAskCouncil: (() => void) | undefined;
  onMakeTask: (() => void) | undefined;
}

function ThreadRow({
  item,
  current,
  active,
  renaming,
  href,
  renderLink,
  onLinkClick,
  onFocusRow,
  onStartRename,
  onEndRename,
  onArchive,
  onAskCouncil,
  onMakeTask,
}: RowProps) {
  const intl = useIntl();
  const titleRef = useRef<HTMLSpanElement>(null);
  // The tooltip shows the whole title only when the row cuts it (20-chat.md §5.2).
  const shown = item.title ?? intl.formatMessage({ id: "threadList.untitled" });
  const cut = useTextCut(
    titleRef,
    `${shown}
${renaming}`,
  );
  const tabIndex = active ? 0 : -1;

  const link = useRender({
    defaultTagName: "a",
    render: renderLink,
    props: {
      href,
      className: "eulen-thread-link",
      "aria-current": current ? ("page" as const) : undefined,
      tabIndex,
      "data-thread-link": "",
      onClick: onLinkClick,
      onFocus: onFocusRow,
      children: (
        <>
          <span
            ref={titleRef}
            className="eulen-thread-title"
            dir="auto"
            data-untitled={item.title === null ? "" : undefined}
          >
            {shown}
          </span>
          {item.shared ? (
            <span className="eulen-thread-mark" aria-hidden="true">
              <Users strokeWidth={2} />
            </span>
          ) : null}
          {item.answering ? (
            <span className="eulen-thread-mark" aria-hidden="true">
              <Spinner />
            </span>
          ) : null}
          {/* Read after the title, as their own words: a space between them keeps them apart in the
              link's name (the name joins its parts' trimmed texts). */}
          {item.shared ? " " : null}
          {item.shared ? (
            <span className="eulen-visually-hidden">
              {intl.formatMessage({ id: "threadList.shared" })}
            </span>
          ) : null}
          {item.answering ? " " : null}
          {item.answering ? (
            <span className="eulen-visually-hidden">
              {intl.formatMessage({ id: "threadList.answering" })}
            </span>
          ) : null}
        </>
      ),
    },
  });

  return (
    <div
      className="eulen-thread-row"
      data-current={current ? "" : undefined}
      data-renaming={renaming ? "" : undefined}
      data-thread-id={item.id}
    >
      {renaming ? (
        <InlineRename
          value={item.title ?? ""}
          label={intl.formatMessage({ id: "threadMenu.titleLabel" })}
          onSave={(title, end) => onEndRename(title, end)}
          onCancel={(end) => onEndRename(null, end)}
        />
      ) : (
        <>
          <Tooltip label={shown} side="inline-end" disabled={!cut}>
            {link}
          </Tooltip>
          {item.canManage || onAskCouncil !== undefined || onMakeTask !== undefined ? (
            <ThreadMenu
              title={shown}
              tabIndex={tabIndex}
              className="eulen-thread-more"
              onRename={item.canManage ? onStartRename : undefined}
              onArchive={item.canManage ? onArchive : undefined}
              onAskCouncil={onAskCouncil}
              onMakeTask={onMakeTask}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

/**
 * The rail's threads (components/ThreadList.md, 20-chat.md §5.2): most recent activity first (W3), in
 * groups by when each was last active; virtualized for any length (FRONTEND_TECH_STACK.md §3.7),
 * loading the next page as its end comes into view. The list is one tab stop: the arrow keys, Home
 * and End move between threads, and Tab moves from a thread to its More button and on out of the list.
 * The sliding highlight (D31) follows the pointer and the keyboard. A thread is renamed in place;
 * archiving moves focus to the thread that takes its place.
 */
export function ThreadList({
  items,
  status,
  currentId,
  getHref,
  renderLink,
  onNavigate,
  onRename,
  onArchive,
  onAskCouncil,
  onMakeTask,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  failure,
  moreFailure,
  offline = false,
  now,
  timeZone,
}: ThreadListProps) {
  const intl = useIntl();
  const scroller = useRef<HTMLDivElement>(null);
  const at = now ?? new Date();
  const entries = entriesOf(items, at, timeZone);

  // The thread holding the list's one tab stop: the one last focused, or the current, or the first.
  const [activeId, setActiveId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const tabId =
    (activeId !== null && items.some((item) => item.id === activeId) ? activeId : null) ??
    (currentId != null && items.some((item) => item.id === currentId) ? currentId : null) ??
    items[0]?.id ??
    null;
  const tabEntry = entries.findIndex((entry) => entry.kind === "thread" && entry.key === tabId);

  // TanStack Virtual's instance is read afresh on every render, by design; the app does not run the
  // React Compiler.
  // oxlint-disable-next-line react/incompatible-library, react-compiler/incompatible-library
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLElement>({
    count: entries.length,
    getScrollElement: () => scroller.current,
    estimateSize: (index) => (entries[index]?.kind === "group" ? MEASURES.group : MEASURES.row),
    getItemKey: (index) => entries[index]?.key ?? String(index),
    overscan: MEASURES.overscan,
    // The tab stop and a row being renamed stay drawn wherever the list is scrolled.
    rangeExtractor: (range) => {
      const keep = [tabEntry, entries.findIndex((entry) => entry.key === renamingId)].filter(
        (index) => index >= 0,
      );
      const indexes = defaultRangeExtractor(range);
      const missing = keep.filter((index) => !indexes.includes(index));
      return missing.length === 0 ? indexes : [...indexes, ...missing].toSorted((a, b) => a - b);
    },
  });

  const virtualItems = virtualizer.getVirtualItems();
  const lastDrawn = virtualItems.at(-1)?.index ?? -1;

  // The next page: asked once as the end comes near, and again only after more threads arrive.
  const asked = useRef(false);
  useEffect(() => {
    asked.current = false;
  }, [items.length]);
  useEffect(() => {
    if (status !== "ready" || !hasMore || loadingMore || offline || moreFailure || !onLoadMore) {
      return;
    }
    if (asked.current || lastDrawn < entries.length - 1 - MEASURES.ahead) return;
    asked.current = true;
    onLoadMore();
  }, [status, hasMore, loadingMore, offline, moreFailure, onLoadMore, lastDrawn, entries.length]);

  /** Brings a thread into view and gives its link focus once it is drawn. */
  const focusThread = (id: string) => {
    const index = entries.findIndex((entry) => entry.kind === "thread" && entry.key === id);
    if (index < 0) return;
    setActiveId(id);
    virtualizer.scrollToIndex(index, { align: "auto" });
    requestAnimationFrame(() => {
      scroller.current
        ?.querySelector<HTMLElement>(`[data-thread-id="${CSS.escape(id)}"] [data-thread-link]`)
        ?.focus();
    });
  };

  // Archiving removes the row under focus: focus goes to the thread that takes its place, or the one
  // before it at the end of the list, or to the empty list's words when it was the last, so it is
  // never dropped on the page.
  const emptyNote = useRef<HTMLParagraphElement>(null);
  const refocusAt = useRef<number | null>(null);
  useLayoutEffect(() => {
    const index = refocusAt.current;
    if (index === null) return;
    refocusAt.current = null;
    const next = items[Math.min(index, items.length - 1)];
    if (next) focusThread(next.id);
    else emptyNote.current?.focus();
  });

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (renamingId !== null) return;
    if (!(event.target instanceof Element)) return;
    const row = event.target.closest<HTMLElement>("[data-thread-id]");
    if (!row) return;
    const position = items.findIndex((item) => item.id === row.dataset["threadId"]);
    let next: number;
    switch (event.key) {
      case "ArrowDown":
        next = position + 1;
        break;
      case "ArrowUp":
        next = position - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = items.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const target = items[Math.max(0, Math.min(next, items.length - 1))];
    if (target) focusThread(target.id);
  };

  let body: ReactNode;
  if (status === "loading") {
    body = (
      <div className="eulen-thread-list-state">
        <Placeholder variant="rows" count={6} />
        <output className="eulen-visually-hidden">
          {intl.formatMessage({ id: "threadList.loading" })}
        </output>
      </div>
    );
  } else if (status === "failed") {
    body = (
      <StateMessage
        className="eulen-thread-list-state"
        tone="failure"
        headingLevel={3}
        title={intl.formatMessage({ id: "threadList.failed" })}
        reference={failure?.reference}
        action={
          failure ? (
            <Button variant="outline" size="sm" onClick={failure.onRetry}>
              {intl.formatMessage({ id: "threadList.retry" })}
            </Button>
          ) : undefined
        }
      />
    );
  } else if (items.length === 0) {
    body = (
      // It takes focus only when the last thread was archived (WCAG 2.4.3).
      <p ref={emptyNote} className="eulen-thread-list-empty" dir="auto" tabIndex={-1}>
        {intl.formatMessage({ id: "threadList.empty" })}
      </p>
    );
  } else {
    body = (
      // The list's arrow keys, Home and End (one tab stop for the whole list); each link is the stop.
      // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
      <div ref={scroller} className="eulen-thread-list-scroller" onKeyDown={onKeyDown}>
        <div
          className="eulen-thread-list-body"
          style={{ blockSize: `${virtualizer.getTotalSize()}px` }}
        >
          <ItemHighlight items=".eulen-thread-row" className="eulen-thread-highlight" />
          {virtualItems.map((row) => {
            const entry = entries[row.index];
            if (entry === undefined) return null;
            return (
              <div
                key={row.key}
                ref={virtualizer.measureElement}
                data-index={row.index}
                className="eulen-thread-list-item"
                // Placed by offset, not transform: the sliding highlight measures rows by their offsets.
                style={{ insetBlockStart: `${row.start}px` }}
              >
                {entry.kind === "group" ? (
                  <GroupLabel
                    group={entry.group}
                    now={at}
                    {...(timeZone === undefined ? {} : { timeZone })}
                  />
                ) : (
                  <ThreadRow
                    item={entry.item}
                    current={entry.item.id === currentId}
                    active={entry.item.id === tabId}
                    renaming={entry.item.id === renamingId}
                    href={getHref(entry.item.id)}
                    renderLink={renderLink}
                    onFocusRow={() => setActiveId(entry.item.id)}
                    onLinkClick={(event) => {
                      // A link opened in another tab or window leaves this page as it is.
                      if (!isPlainClick(event)) return;
                      cue("navigate", { emphasis: "subtle", input: soundInput(event) });
                      onNavigate?.(entry.item.id);
                    }}
                    onStartRename={() => setRenamingId(entry.item.id)}
                    onEndRename={(title, end) => {
                      setRenamingId(null);
                      if (title !== null) onRename(entry.item.id, title);
                      // After Enter or Escape focus returns to the thread; after a click elsewhere
                      // it stays where the student put it.
                      if (end === "key") focusThread(entry.item.id);
                    }}
                    onArchive={() => {
                      refocusAt.current = entry.thread;
                      cue("close", { emphasis: "subtle" });
                      onArchive(entry.item.id);
                    }}
                    onAskCouncil={
                      onAskCouncil === undefined ? undefined : () => onAskCouncil(entry.item.id)
                    }
                    // A task's results go to its conversation, which must be the student's own.
                    onMakeTask={
                      onMakeTask === undefined || !entry.item.canManage
                        ? undefined
                        : () => onMakeTask(entry.item.id)
                    }
                  />
                )}
              </div>
            );
          })}
        </div>
        {loadingMore ? (
          <output className="eulen-thread-list-more">
            <Spinner />
            <span>{intl.formatMessage({ id: "threadList.loadingMore" })}</span>
          </output>
        ) : null}
        {moreFailure && !offline ? (
          <div className="eulen-thread-list-more" role="alert">
            <span dir="auto">{intl.formatMessage({ id: "threadList.moreFailed" })}</span>
            <Button variant="outline" size="sm" onClick={moreFailure.onRetry}>
              {intl.formatMessage({ id: "threadList.retry" })}
            </Button>
          </div>
        ) : null}
        {offline && hasMore ? (
          <p className="eulen-thread-list-more" dir="auto">
            {intl.formatMessage({ id: "threadList.offlineMore" })}
          </p>
        ) : null}
      </div>
    );
  }

  return <div className="eulen-thread-list">{body}</div>;
}
