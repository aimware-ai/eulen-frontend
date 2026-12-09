import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual";
import { ArrowDown } from "lucide-react";
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import { IconButton } from "../button";
import { Spinner } from "../spinner/Spinner";
import "./message-list.css";

/** The list's own measures (docs/design/components/MessageList.md §Behavior), in CSS pixels. */
const MEASURES = {
  /** A message's height before it is measured. Close to a short exchange's, so the first frame barely moves. */
  estimate: 160,
  /** Messages drawn beyond each edge, so a fast scroll or a page key finds them ready. */
  overscan: 6,
  /** Within this of the end, the list counts as at the end, and follows what arrives. */
  pinned: 8,
  /** Farther than this from the end, "Jump to latest" is offered. */
  jump: 160,
  /** Within this of the top, earlier messages are asked for. */
  older: 480,
} as const;

export interface MessageListProps<Item> {
  /** The messages, oldest first. Earlier ones are prepended as they load; the reader's place stays. */
  items: readonly Item[];
  /** A stable key per message (its id), so a message keeps its measured height as others arrive. */
  getKey: (item: Item) => string;
  /** Draws one message: a `UserMessage` or an `AssistantMessage`. */
  renderItem: (item: Item, index: number) => ReactNode;
  /** Names each message for assistive technology: "Your message", "Answer". */
  getItemLabel: (item: Item) => string;
  /** There are earlier messages to load (a cursor remains). */
  hasOlder?: boolean | undefined;
  /** Earlier messages are being loaded now. */
  loadingOlder?: boolean | undefined;
  /** Loads the page before the first message. Called once per approach to the top. */
  onLoadOlder?: (() => void) | undefined;
  /**
   * Said politely, once, whenever it changes to a new text: an answer that finished ("Answer ready"),
   * never each word as it arrives. The caller decides when and what.
   */
  announcement?: string | undefined;
  /** Names the list. Default "Conversation". */
  label?: string | undefined;
  className?: string | undefined;
  /**
   * The key of the message to open at, instead of the latest (a message a search found): it is brought
   * into view and given focus, once, when the list opens. A key not in the list opens at the latest.
   */
  openAt?: string | undefined;
}

/**
 * The scrolling conversation: a feed of messages (WAI-ARIA `feed`), virtualized with TanStack Virtual
 * so a conversation of any length draws only what is near the view (FRONTEND_TECH_STACK.md §3.7).
 * It opens at the latest message and stays there while an answer grows, unless the reader has scrolled
 * up; then "Jump to latest" brings them back. Earlier messages load as the reader nears the top, and
 * prepending them never moves what the reader is looking at.
 */
export function MessageList<Item>({
  items,
  getKey,
  renderItem,
  getItemLabel,
  hasOlder = false,
  loadingOlder = false,
  onLoadOlder,
  announcement,
  label,
  className,
  openAt,
}: MessageListProps<Item>) {
  const intl = useIntl();
  const reduced = useReducedMotion();
  const scroller = useRef<HTMLDivElement>(null);
  const keyAt = (index: number) => {
    const item = items[index];
    return item === undefined ? String(index) : getKey(item);
  };

  // The message that holds the feed's one tab stop: the last one focused, or the latest.
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const lastKey = items.length > 0 ? keyAt(items.length - 1) : null;
  const tabKey =
    activeKey !== null && items.some((item) => getKey(item) === activeKey) ? activeKey : lastKey;
  const tabIndex = tabKey === null ? -1 : items.findIndex((item) => getKey(item) === tabKey);

  // TanStack Virtual's instance is read afresh on every render, by design; nothing here is memoized
  // around it, and the app does not run the React Compiler.
  // oxlint-disable-next-line react/incompatible-library, react-compiler/incompatible-library
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLElement>({
    count: items.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => MEASURES.estimate,
    getItemKey: keyAt,
    overscan: MEASURES.overscan,
    // The feed's tab stop stays drawn wherever the reader has scrolled, so Tab always reaches the feed
    // and a focused message is never taken from under its focus.
    rangeExtractor: (range) => {
      const indexes = defaultRangeExtractor(range);
      return tabIndex < 0 || indexes.includes(tabIndex)
        ? indexes
        : [...indexes, tabIndex].toSorted((a, b) => a - b);
    },
    // A chat list: anchored at its end, so prepending keeps the reader's message where it was and
    // growth at the end keeps a reader who is there at the end; appending follows them.
    anchorTo: "end",
    followOnAppend: true,
    scrollEndThreshold: MEASURES.pinned,
    // The virtualizer writes each message's place and the list's height straight to the page, in the
    // frame it measures them, so an answer growing at the end stays in view without waiting a render
    // (through a render, the list's height trailed the drawn answer by a line: measured in Chromium).
    directDomUpdates: true,
  });

  // Opens at the latest message, or at the one asked for, which then holds the feed's tab stop and focus.
  const opened = useRef(false);
  useLayoutEffect(() => {
    if (opened.current || items.length === 0) return;
    opened.current = true;
    const index = openAt === undefined ? -1 : items.findIndex((item) => getKey(item) === openAt);
    if (index < 0) {
      virtualizer.scrollToEnd();
      return;
    }
    setActiveKey(openAt ?? null);
    virtualizer.scrollToIndex(index, { align: "start" });
    requestAnimationFrame(() => {
      scroller.current?.querySelector<HTMLElement>(`[data-message-index="${index}"]`)?.focus();
    });
  }, [items, openAt, getKey, virtualizer]);

  // Earlier messages: asked for once each time the reader nears the top, read from the scroller itself
  // (a render's offset can lag the scroll), or at once while the messages do not fill the view.
  const asked = useRef(false);
  // Asked again only once more messages have arrived, or after the reader has left the top: a load
  // that fails is not retried in a loop.
  useEffect(() => {
    asked.current = false;
  }, [items.length]);
  const askForOlder = () => {
    if (!hasOlder || loadingOlder || asked.current || !onLoadOlder) return;
    asked.current = true;
    onLoadOlder();
  };

  const onScroll = () => {
    const element = scroller.current;
    if (!element || !opened.current) return;
    const fromEnd = element.scrollHeight - element.clientHeight - element.scrollTop;
    if (element.scrollTop >= MEASURES.older) asked.current = false;
    else if (fromEnd > MEASURES.pinned) askForOlder();
  };
  useEffect(() => {
    const element = scroller.current;
    if (element && opened.current && element.scrollHeight <= element.clientHeight) askForOlder();
  });

  const farFromEnd = items.length > 0 && virtualizer.getDistanceFromEnd() > MEASURES.jump;

  /** Brings message `index` into view and gives it focus once it is drawn. */
  const focusMessage = (index: number) => {
    virtualizer.scrollToIndex(index, { align: "auto" });
    requestAnimationFrame(() => {
      scroller.current?.querySelector<HTMLElement>(`[data-message-index="${index}"]`)?.focus();
    });
  };

  // The feed's keys (WAI-ARIA feed pattern): Page Down and Page Up move between messages.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "PageDown" && event.key !== "PageUp") return;
    if (!(event.target instanceof Element)) return;
    const article = event.target.closest<HTMLElement>("[data-message-index]");
    if (!article || !scroller.current?.contains(article)) return;
    event.preventDefault();
    const index = Number(article.dataset["messageIndex"]);
    const next = event.key === "PageDown" ? index + 1 : index - 1;
    if (next < 0) {
      askForOlder();
      return;
    }
    if (next >= items.length) return;
    focusMessage(next);
  };

  const jump = () => {
    // Back to now: `navigate`, subtle, forward (15-sound.md §4, a step through the conversation).
    cue("navigate", { emphasis: "subtle", direction: "forward" });
    virtualizer.scrollToEnd({ behavior: reduced ? "auto" : "smooth" });
    if (items.length > 0) {
      setActiveKey(keyAt(items.length - 1));
      focusMessage(items.length - 1);
    }
  };

  return (
    <div
      className={["eulen-message-list", className].filter(Boolean).join(" ")}
      data-reduced-motion={reduced ? "" : undefined}
    >
      {/* The feed's Page Up and Page Down (WAI-ARIA feed pattern); its messages are the focus stops. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        ref={scroller}
        className="eulen-message-list-scroller"
        role="feed"
        aria-label={label ?? intl.formatMessage({ id: "messageList.label" })}
        aria-busy={loadingOlder || undefined}
        onKeyDown={onKeyDown}
        onScroll={onScroll}
      >
        <div ref={virtualizer.containerRef} className="eulen-message-list-body">
          {virtualizer.getVirtualItems().map((row) => {
            const item = items[row.index];
            if (item === undefined) return null;
            return (
              // A feed's articles take focus (WAI-ARIA feed pattern), with one tab stop: the last read.
              // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
              <article
                key={row.key}
                ref={virtualizer.measureElement}
                data-index={row.index}
                data-message-index={row.index}
                className="eulen-message-list-item"
                aria-label={getItemLabel(item)}
                aria-posinset={row.index + 1}
                // While earlier messages remain, the conversation's full length is not known.
                aria-setsize={hasOlder ? -1 : items.length}
                // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                tabIndex={String(row.key) === tabKey ? 0 : -1}
                onFocus={(event) => {
                  if (event.target === event.currentTarget) setActiveKey(String(row.key));
                }}
              >
                <div className="eulen-message-list-column">{renderItem(item, row.index)}</div>
              </article>
            );
          })}
        </div>
      </div>
      {loadingOlder ? (
        <output className="eulen-message-list-older">
          <Spinner />
          <span>{intl.formatMessage({ id: "messageList.olderLoading" })}</span>
        </output>
      ) : null}
      {farFromEnd ? (
        <IconButton
          variant="secondary"
          className="eulen-message-list-jump"
          label={intl.formatMessage({ id: "messageList.jump" })}
          onClick={(event) => {
            event.preventDefault();
            jump();
          }}
        >
          <ArrowDown strokeWidth={2} />
        </IconButton>
      ) : null}
      <output className="eulen-visually-hidden">{announcement}</output>
    </div>
  );
}
