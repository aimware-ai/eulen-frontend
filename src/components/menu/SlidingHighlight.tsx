import { useLayoutEffect, useRef } from "react";
import { slideHighlight } from "../highlight/slide-highlight";

/**
 * The menu surface's sliding highlight (docs/design/components/Dropdown.md §Motion), shared by the
 * Dropdown, the Select and the split button's menu: Eulen's sliding highlight standard
 * (docs/design/09-motion.md §4.10), drawn by src/components/highlight/slide-highlight.ts.
 *
 * It follows the rows Base UI marks as `data-highlighted`, by pointer or keyboard, so it works the same
 * over Base UI Menu and Base UI Select (Select reports no highlight callback). Where it goes, in order:
 * 1. the highlighted row;
 * 2. a submenu trigger whose submenu is open, so the path stays lit;
 * 3. where it already is, while the pointer is still inside the popup (over a label, a separator or
 *    the padding), so it does not flicker between rows;
 * 4. the chosen row (`data-rest` with `data-checked` or `data-selected`), when `restOnChecked`;
 * 5. nowhere: it fades out where it was, and the next row it reaches it glides to from there.
 *
 * Rows marked `data-highlight="none"` (the segments of a segmented row, which have their own
 * indicator) hide it. A disabled row takes it only while the keyboard is on it, never as a resting
 * place.
 */

const ROW = ".eulen-menu-item";
const OBSERVED = ["data-highlighted", "data-popup-open", "data-checked", "data-selected"];

/** Rows that belong to this popup, not to a popup nested in it. */
function ownRows(popup: HTMLElement, selector: string): HTMLElement[] {
  return [...popup.querySelectorAll<HTMLElement>(selector)].filter(
    (row) => row.closest(".eulen-menu") === popup,
  );
}

function usable(row: HTMLElement | undefined): row is HTMLElement {
  return row !== undefined && !row.hasAttribute("data-disabled");
}

export interface SlidingHighlightProps {
  /** Rest on the chosen row when nothing else is highlighted. Default `true`. */
  restOnChecked?: boolean;
}

/** Render as the first child of a menu popup (`.eulen-menu`). */
export function SlidingHighlight({ restOnChecked = true }: SlidingHighlightProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const surface = ref.current;
    const popup = surface?.parentElement;
    if (!surface || !popup) return undefined;

    const { stop } = slideHighlight(surface, popup, {
      attributes: OBSERVED,
      target: ({ pointerInside, current }) => {
        const highlighted = ownRows(popup, "[data-highlighted]")[0];
        if (highlighted) {
          // A disabled row takes the highlight only from the keyboard (the pointer passes through it),
          // and keeps it, so the reader can see where focus is while it is announced as unavailable.
          const row = highlighted.matches(ROW) && highlighted.dataset.highlight !== "none";
          return row ? highlighted : null;
        }
        const open = ownRows(popup, `${ROW}[data-popup-open]`)[0];
        if (usable(open)) return open;
        if (pointerInside && current) return "hold";
        if (restOnChecked) {
          const chosen = ownRows(
            popup,
            `${ROW}[data-rest][data-checked], ${ROW}[data-rest][data-selected]`,
          )[0];
          if (usable(chosen)) return chosen;
        }
        return null;
      },
    });
    return stop;
  }, [restOnChecked]);

  return <span ref={ref} className="eulen-highlight eulen-menu-highlight" aria-hidden="true" />;
}
