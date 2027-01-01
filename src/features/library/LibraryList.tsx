import { useNavigate } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { BookOpen, Quote } from "lucide-react";
import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { fileKind } from "../../components/attachment";
import { FileTypeIcon } from "../../components/attachment/FileTypeIcon";
import { Button } from "../../components/button";
import { Checkbox } from "../../components/checkbox";
import { RetractedBadge } from "../../components/source/Retracted";
import { Spinner } from "../../components/spinner/Spinner";
import { isPlainClick } from "../../lib/layout/click";
import type { Filed } from "../courses/filing";
import { isReading, type LibraryItem, type ReferenceFormat } from "./api";
import { ItemMenu } from "./ItemMenu";
import { detailLine, titleOf } from "./words";
import "./library.css";

/** Rows drawn beyond the visible ones, so Tab and the arrow keys reach the next ones in place. */
const OVERSCAN = 8;
/** A row's height before it is measured: two lines and its padding. */
const ESTIMATE = 72;
/** How close to the end of what is loaded the next page is asked for. */
const LOAD_AHEAD = 10;
/** The most tags a row shows before "+N" (26-library.md B4). */
const ROW_TAGS = 3;

export interface LibraryListProps {
  items: readonly LibraryItem[];
  /** The page that scrolls: the list draws only the rows in and near its view. */
  scroller: RefObject<HTMLElement | null>;
  hasMore: boolean;
  loadingMore: boolean;
  /** Loading the next page failed: says so at the end with Try again. */
  moreFailed: boolean;
  onLoadMore: () => void;
  selecting: boolean;
  selected: ReadonlySet<string>;
  onSelectedChange: (id: string, selected: boolean) => void;
  /** Absent while nothing can be asked (the free answer is used). */
  onAsk?: ((item: LibraryItem) => void) | undefined;
  onExport?: ((item: LibraryItem, format: ReferenceFormat) => void) | undefined;
  /** Each item as filing under a course needs it. */
  filing: (item: LibraryItem) => Filed;
  /** Absent on a course's page: there an item is taken out of the course, never removed. */
  onRemove?: ((item: LibraryItem) => void) | undefined;
}

/** The icon for an item's kind: the file's type, a quote for a passage, a book for a reference. */
function KindIcon({ item }: { item: LibraryItem }) {
  if (item.kind === "upload") {
    return <FileTypeIcon kind={fileKind(item.mime ?? "", item.title)} strokeWidth={2} />;
  }
  if (item.kind === "pinned_passage") return <Quote strokeWidth={2} />;
  return <BookOpen strokeWidth={2} />;
}

/**
 * The Library's items (26-library.md §4.1; A §12, L2): a list of links, newest first, drawn only near
 * the view as the page scrolls (FRONTEND_TECH_STACK.md §3.7), each with its kind, details and up to
 * three tags, and its More menu. In Select mode each row's icon becomes its checkbox. The next page is
 * asked for as the end comes near.
 */
export function LibraryList({
  items,
  scroller,
  hasMore,
  loadingMore,
  moreFailed,
  onLoadMore,
  selecting,
  selected,
  onSelectedChange,
  onAsk,
  onExport,
  filing,
  onRemove,
}: LibraryListProps) {
  const intl = useIntl();
  const navigate = useNavigate();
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
    count: items.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ESTIMATE,
    getItemKey: (index) => items[index]?.id ?? String(index),
    overscan: OVERSCAN,
    scrollMargin: margin,
  });
  const rows = virtualizer.getVirtualItems();
  const last = rows.at(-1)?.index ?? -1;

  useEffect(() => {
    if (hasMore && !loadingMore && !moreFailed && last >= items.length - LOAD_AHEAD) onLoadMore();
  }, [hasMore, loadingMore, moreFailed, last, items.length, onLoadMore]);

  return (
    <>
      <ul
        ref={list}
        className="eulen-library-list"
        aria-label={intl.formatMessage({ id: "library.list.label" })}
        style={{ blockSize: `${virtualizer.getTotalSize()}px` }}
      >
        {rows.map((row) => {
          const item = items[row.index];
          if (item === undefined) return null;
          const title = titleOf(item, intl);
          const reading = isReading(item);
          const failed = item.ingest_status === "failed";
          const details = detailLine(item, intl);
          return (
            <li
              key={row.key}
              ref={virtualizer.measureElement}
              data-index={row.index}
              aria-setsize={hasMore ? -1 : items.length}
              aria-posinset={row.index + 1}
              className="eulen-library-row"
              data-selected={selecting && selected.has(item.id) ? "" : undefined}
              style={{ transform: `translateY(${row.start - virtualizer.options.scrollMargin}px)` }}
            >
              <span className="eulen-library-row-lead">
                {selecting ? (
                  <Checkbox
                    aria-label={intl.formatMessage({ id: "library.select.item" }, { title })}
                    checked={selected.has(item.id)}
                    onCheckedChange={(checked) => onSelectedChange(item.id, checked)}
                  />
                ) : (
                  <span className="eulen-library-row-icon" aria-hidden="true">
                    <KindIcon item={item} />
                  </span>
                )}
              </span>
              <a
                href={`/library/${encodeURIComponent(item.id)}`}
                className="eulen-library-row-link"
                onClick={(event) => {
                  if (selecting) {
                    // In Select mode a row's press chooses it, as its checkbox does.
                    event.preventDefault();
                    onSelectedChange(item.id, !selected.has(item.id));
                    return;
                  }
                  // A plain click opens it in place; another (a new tab, a modifier) keeps the link's.
                  if (!isPlainClick(event)) return;
                  event.preventDefault();
                  void navigate({ to: "/library/$itemId", params: { itemId: item.id } });
                }}
              >
                <span className="eulen-library-row-title" dir="auto">
                  {title}
                </span>
                <span className="eulen-library-row-details">
                  {reading ? (
                    <span className="eulen-library-row-status">
                      <Spinner />
                      {intl.formatMessage({ id: "library.reading" })}
                    </span>
                  ) : null}
                  {failed ? (
                    <span className="eulen-library-row-status" data-tone="failure">
                      {intl.formatMessage({ id: "library.readFailed" })}
                    </span>
                  ) : null}
                  {item.source_retracted ? <RetractedBadge /> : null}
                  <span dir="auto">{details}</span>
                </span>
                {item.tags.length > 0 ? (
                  <span className="eulen-library-row-tags">
                    {item.tags.slice(0, ROW_TAGS).map((tag) => (
                      <span key={tag} className="eulen-library-tag" dir="auto">
                        {tag}
                      </span>
                    ))}
                    {item.tags.length > ROW_TAGS ? (
                      <span className="eulen-library-tag" data-more="">
                        {intl.formatMessage(
                          { id: "library.moreTags" },
                          { count: item.tags.length - ROW_TAGS },
                        )}
                      </span>
                    ) : null}
                  </span>
                ) : null}
              </a>
              {selecting ? null : (
                <ItemMenu
                  title={title}
                  className="eulen-library-row-menu"
                  onOpen={() =>
                    void navigate({ to: "/library/$itemId", params: { itemId: item.id } })
                  }
                  onAsk={reading || failed || onAsk === undefined ? undefined : () => onAsk(item)}
                  onExport={onExport === undefined ? undefined : (format) => onExport(item, format)}
                  filing={filing(item)}
                  onRemove={onRemove === undefined ? undefined : () => onRemove(item)}
                />
              )}
            </li>
          );
        })}
      </ul>
      {loadingMore ? (
        <output className="eulen-library-more">
          <Spinner />
          {intl.formatMessage({ id: "library.loadingMore" })}
        </output>
      ) : null}
      {moreFailed ? (
        <div className="eulen-library-more" role="alert">
          <span>{intl.formatMessage({ id: "library.moreFailed" })}</span>
          <Button variant="outline" size="sm" onClick={onLoadMore}>
            {intl.formatMessage({ id: "library.tryAgain" })}
          </Button>
        </div>
      ) : null}
    </>
  );
}
