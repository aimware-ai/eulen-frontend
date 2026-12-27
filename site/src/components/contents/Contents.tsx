import { type MouseEvent, useEffect, useRef, useState } from "react";
import "./contents.css";

/** One part of a page, as the page's contents name it. */
export interface ContentsItem {
  /** The part's id, which is its address on the page (`/product#writer`). */
  id: string;
  label: string;
  /** The part's number, already formatted for the language, where a page numbers its parts. */
  number?: string;
}

/**
 * The part being read: the first of those crossing a band in the upper part of the screen, so the
 * contents mark the one in front of the reader. `null` before the page's scripts run, and above the
 * first part.
 */
export function useCurrentPart(ids: readonly string[]): string | null {
  const [current, setCurrent] = useState<string | null>(null);
  useEffect(() => {
    const elements = ids.flatMap((id) => {
      const element = document.getElementById(id);
      return element === null ? [] : [element];
    });
    if (elements.length === 0) return undefined;
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target);
          else visible.delete(entry.target);
        }
        const first = elements.find((element) => visible.has(element));
        if (first !== undefined) setCurrent(first.id);
        // None crosses the band: between two parts the last one stays marked, above them all none is.
        else if ((elements[0]?.getBoundingClientRect().top ?? 0) > 0) setCurrent(null);
      },
      // A band across the upper part of the screen, under the header.
      { rootMargin: "-20% 0px -55% 0px" },
    );
    for (const element of elements) observer.observe(element);
    return () => observer.disconnect();
  }, [ids]);
  return current;
}

export interface ContentsProps {
  /** What the contents are called ("On this page"): the title of both forms, and their name. */
  label: string;
  items: readonly ContentsItem[];
  /** The part being read (`useCurrentPart`), marked in the list. */
  current: string | null;
}

/**
 * A page's contents, in two forms: a list that stays beside the parts while they scroll, and one closed
 * row above them for narrow widths, which closes again when a part is chosen. The page's own stylesheet
 * shows one or the other by the page's width (`.site-contents`, `.site-contents-narrow`), so only one is
 * ever offered. The part being read is marked by its weight and its edge, never by color alone.
 */
export function Contents({ label, items, current }: ContentsProps) {
  const beside = useRef<HTMLElement>(null);

  // Contents too long for the window scroll in their own place, so the marked part is kept in view there.
  // Only the list is moved: `scrollIntoView` could move the page the person is reading.
  useEffect(() => {
    const nav = beside.current;
    if (nav === null) return;
    if (current === null) {
      nav.scrollTop = 0;
      return;
    }
    const link = [...nav.querySelectorAll("a")].find((each) => each.hash === `#${current}`);
    if (link === undefined) return;
    const frame = nav.getBoundingClientRect();
    const mark = link.getBoundingClientRect();
    if (mark.top < frame.top) nav.scrollTop -= frame.top - mark.top + mark.height;
    else if (mark.bottom > frame.bottom) nav.scrollTop += mark.bottom - frame.bottom + mark.height;
  }, [current]);

  const numbered = items.some((item) => item.number !== undefined);
  const list = (onChoose?: (event: MouseEvent<HTMLAnchorElement>) => void) => (
    <ol className="site-contents-list" data-numbered={numbered ? "" : undefined}>
      {items.map((item) => (
        <li key={item.id}>
          <a
            className="site-contents-link"
            href={`#${item.id}`}
            aria-current={current === item.id ? "location" : undefined}
            onClick={onChoose}
          >
            {numbered ? (
              <span className="site-contents-number" aria-hidden="true">
                {item.number ?? ""}
              </span>
            ) : null}
            <span>{item.label}</span>
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <>
      <nav ref={beside} className="site-contents" aria-label={label}>
        <p className="site-contents-title" aria-hidden="true">
          {label}
        </p>
        {list()}
      </nav>
      <details className="site-contents-narrow">
        <summary className="site-contents-summary">{label}</summary>
        <nav aria-label={label}>
          {list((event) => event.currentTarget.closest("details")?.removeAttribute("open"))}
        </nav>
      </details>
    </>
  );
}
