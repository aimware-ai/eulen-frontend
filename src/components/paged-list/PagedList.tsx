import { useVirtualizer } from "@tanstack/react-virtual";
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "../button";
import { Spinner } from "../spinner/Spinner";
import "./paged-list.css";

/** Rows drawn beyond the visible ones, so Tab reaches the next ones in place. */
const OVERSCAN = 8;
/** How close to the end of what is loaded the next page is asked for. */
const LOAD_AHEAD = 10;

export interface PagedListProps<T> {
  items: readonly T[];
  getKey: (item: T) => string;
  /** One row's content, inside its list item: usually a link and its details. */
  renderRow: (item: T) => ReactNode;
  /** The list's accessible name. */
  label: string;
  /** The page that scrolls: the list draws only the rows in and near its view. */
  scroller: RefObject<HTMLElement | null>;
  /** A row's height before it is measured, in px. */
  estimate: number;
  hasMore: boolean;
  loadingMore: boolean;
  /** Loading the next page failed: says so at the end with Try again. */
  moreFailed: boolean;
  onLoadMore: () => void;
  words: { loadingMore: string; moreFailed: string; tryAgain: string };
}

/**
 * A list of any length, read a page at a time (components/PagedList.md): rows drawn only near the view as
 * the page scrolls (FRONTEND_TECH_STACK.md §3.7), each measured as drawn, the next page asked for as the
 * end comes near, "Loading more" while it comes, and a failure said at the end with Try again. The rows
 * are the caller's; the list keeps their count and position for assistive technology.
 */
export function PagedList<T>({
  items,
  getKey,
  renderRow,
  label,
  scroller,
  estimate,
  hasMore,
  loadingMore,
  moreFailed,
  onLoadMore,
  words,
}: PagedListProps<T>) {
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
    estimateSize: () => estimate,
    getItemKey: (index) => {
      const item = items[index];
      return item === undefined ? String(index) : getKey(item);
    },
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
        className="eulen-paged-list"
        aria-label={label}
        style={{ blockSize: `${virtualizer.getTotalSize()}px` }}
      >
        {rows.map((row) => {
          const item = items[row.index];
          if (item === undefined) return null;
          return (
            <li
              key={row.key}
              ref={virtualizer.measureElement}
              data-index={row.index}
              aria-setsize={hasMore ? -1 : items.length}
              aria-posinset={row.index + 1}
              className="eulen-paged-list-row"
              style={{ transform: `translateY(${row.start - virtualizer.options.scrollMargin}px)` }}
            >
              {renderRow(item)}
            </li>
          );
        })}
      </ul>
      {loadingMore ? (
        <output className="eulen-paged-list-more">
          <Spinner />
          {words.loadingMore}
        </output>
      ) : null}
      {moreFailed ? (
        <div className="eulen-paged-list-more" role="alert">
          <span>{words.moreFailed}</span>
          <Button variant="outline" size="sm" onClick={onLoadMore}>
            {words.tryAgain}
          </Button>
        </div>
      ) : null}
    </>
  );
}
