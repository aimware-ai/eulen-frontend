import { animate } from "motion";
import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";

/**
 * Motion values for the table (docs/design/components/DataTable.md §Motion), in seconds, as Motion
 * takes them.
 *
 * `reorder` (added to 09-motion.md §3): a row that stays glides from where it was drawn to its new
 * place. 320 ms, the same length as `motion.enter`, on an ease-out cubic: the strong ease-out of
 * `motion.resize` lands a row that crosses the table in a tenth of the time and reads as a jump, then
 * a crawl. No overshoot (M5).
 */
export const TABLE_MOTION = {
  reorder: { duration: 0.32, ease: [0.33, 1, 0.68, 1] as [number, number, number, number] },
} as const;

type Controls = ReturnType<typeof animate>;

/** Where each row sits in the table body's layout, by id; a glide's transform does not change it. */
function topsOf(rows: readonly HTMLTableRowElement[]): Map<string, number> {
  return new Map(rows.map((row) => [row.dataset["rowId"] ?? "", row.offsetTop]));
}

/** The vertical offset a row is drawn at right now: a glide under way starts from where it is. */
function drawnShift(row: HTMLElement): number {
  const transform = getComputedStyle(row).transform;
  if (!transform || transform === "none") return 0;
  return new DOMMatrixReadOnly(transform).m42;
}

/**
 * Plays a change of row order (09-motion.md §4.2, M7). Each commit records where each row sits
 * (`offsetTop`, which scrolling does not change). When the order of row ids changes, rows that stayed
 * start from where they were drawn and glide to their new place. Rows that arrive (another page, rows
 * after loading) appear in place, as content that changes does (09-motion.md §4.2), so their text is
 * never drawn part-transparent; rows that left are gone at once, so the table never shows stale data. A row from far away starts just past the
 * visible edge instead of crossing the whole table. The first render never animates, every glide can
 * be interrupted by the next, and with reduced motion the change is instant.
 */
export function useRowGlide(
  body: RefObject<HTMLTableSectionElement | null>,
  order: string,
  reduced: boolean,
): void {
  const last = useRef<{ order: string; tops: Map<string, number> } | null>(null);
  const running = useRef<Controls[]>([]);
  /** A finished glide leaves the list, so an empty list means nothing is moving. */
  const settle = (controls: Controls) => {
    running.current = running.current.filter((item) => item !== controls);
  };

  useLayoutEffect(() => {
    const node = body.current;
    if (!node) return;
    const rows = [...node.querySelectorAll<HTMLTableRowElement>(":scope > tr[data-row-id]")];
    const previous = last.current;
    if (previous?.order === order) {
      // The same order: only where the rows sit is brought up to date (a column hidden, a density
      // changed), so the next change starts from where they really are.
      if (running.current.length === 0) last.current = { order, tops: topsOf(rows) };
      return;
    }

    const moving = running.current.length > 0;
    const drawn = new Map<string, number>();
    if (previous) {
      for (const row of rows) {
        const id = row.dataset["rowId"] ?? "";
        const top = previous.tops.get(id);
        if (top !== undefined) drawn.set(id, top + (moving ? drawnShift(row) : 0));
      }
    }
    for (const controls of running.current) controls.stop();
    running.current = [];
    for (const row of rows) row.style.removeProperty("transform");
    last.current = { order, tops: topsOf(rows) };
    if (!previous || reduced) return;

    const reach =
      node.closest<HTMLElement>(".eulen-data-table-scroll")?.clientHeight ??
      Number.POSITIVE_INFINITY;
    for (const row of rows) {
      const from = drawn.get(row.dataset["rowId"] ?? "");
      // Motion animates a number and the row is drawn from it, so the row's style is set here alone
      // and cleared when the move completes: a row left with any transform would hold its sticky cells
      // against itself instead of the scroll area.
      if (from === undefined) continue;
      const offset = Math.min(Math.max(from - row.offsetTop, -reach), reach);
      if (Math.abs(offset) < 0.5) continue;
      row.style.transform = `translateY(${offset}px)`;
      const controls = animate(offset, 0, {
        ...TABLE_MOTION.reorder,
        onUpdate: (value) => {
          row.style.transform = `translateY(${value}px)`;
        },
        onComplete: () => {
          row.style.removeProperty("transform");
          settle(controls);
        },
      });
      running.current.push(controls);
    }
  });

  // Rows also move without a render (fonts arriving, the window resized, text wrapping anew).
  useEffect(() => {
    const node = body.current;
    if (!node || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => {
      const recorded = last.current;
      if (!recorded || running.current.length > 0) return;
      const rows = [...node.querySelectorAll<HTMLTableRowElement>(":scope > tr[data-row-id]")];
      last.current = { order: recorded.order, tops: topsOf(rows) };
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [body]);

  // Motion becoming reduced mid-glide: the rows land where they were going at once (09-motion.md §5).
  useLayoutEffect(() => {
    const node = body.current;
    if (!reduced || !node || running.current.length === 0) return;
    // Stopped, not completed: completing lands them a frame later, through callbacks that could
    // clear a new glide's transform if the order changed within that frame.
    for (const controls of running.current) controls.stop();
    running.current = [];
    for (const row of node.querySelectorAll<HTMLTableRowElement>(":scope > tr[data-row-id]")) {
      row.style.removeProperty("transform");
    }
  }, [body, reduced]);

  useEffect(
    () => () => {
      for (const controls of running.current) controls.stop();
      running.current = [];
    },
    [],
  );
}
