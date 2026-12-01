import { useLayoutEffect, useRef } from "react";

/**
 * The menu surface's sliding highlight (docs/design/components/Dropdown.md §Motion), shared by the
 * Dropdown, the Select and the split button's menu.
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

/** The row's offset inside `container`, unaffected by the popup's opening scale. */
export function offsetWithin(
  element: HTMLElement,
  container: HTMLElement,
): { x: number; y: number } {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = element;
  while (node && node !== container) {
    x += node.offsetLeft;
    y += node.offsetTop;
    const parent: Element | null = node.offsetParent;
    node = parent instanceof HTMLElement ? parent : null;
  }
  return { x, y };
}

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

    let current: HTMLElement | null = null;
    let placed = false;
    /** Where the surface was last put, to tell a real move from a resize report that changed nothing. */
    let placedAt = "";
    let pointerInside = false;

    const target = (): HTMLElement | null | "hold" => {
      const highlighted = ownRows(popup, "[data-highlighted]")[0];
      if (highlighted) {
        // A disabled row takes the highlight only from the keyboard (the pointer passes through it), and
        // keeps it, so the reader can see where focus is while it is announced as unavailable.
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
    };

    const geometry = (row: HTMLElement) => {
      const { x, y } = offsetWithin(row, popup);
      return { x, y, width: row.offsetWidth, height: row.offsetHeight };
    };

    const place = (row: HTMLElement, instant: boolean) => {
      const { x, y, width, height } = geometry(row);
      surface.toggleAttribute("data-instant", instant);
      surface.style.translate = `${x}px ${y}px`;
      surface.style.width = `${width}px`;
      surface.style.height = `${height}px`;
      placedAt = `${x} ${y} ${width} ${height}`;
      const variant = row.dataset.variant;
      if (variant) surface.dataset.variant = variant;
      else delete surface.dataset.variant;
      surface.toggleAttribute("data-visible", true);
      current = row;
      placed = true;
    };

    const update = () => {
      const next = target();
      if (next === "hold") return;
      if (next === null) {
        surface.removeAttribute("data-visible");
        current = null;
        return;
      }
      if (next === current && surface.hasAttribute("data-visible")) return;
      // The first placement after opening fades in where it is; later ones glide.
      place(next, !placed);
    };

    // The popup changing size (a width that follows the trigger, a font loading) moves the row: the
    // surface follows at once, without gliding. A report that changed nothing for the row (the one a
    // ResizeObserver sends when observing starts, which can arrive late) leaves a glide in progress.
    const follow = () => {
      if (!current || !current.isConnected) return;
      const { x, y, width, height } = geometry(current);
      if (`${x} ${y} ${width} ${height}` !== placedAt) place(current, true);
    };

    const onEnter = () => {
      pointerInside = true;
    };
    const onLeave = () => {
      pointerInside = false;
      update();
    };

    update();
    const observer = new MutationObserver(update);
    observer.observe(popup, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: OBSERVED,
    });
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(follow);
    resize?.observe(popup);
    popup.addEventListener("pointerenter", onEnter);
    popup.addEventListener("pointerleave", onLeave);
    return () => {
      observer.disconnect();
      resize?.disconnect();
      popup.removeEventListener("pointerenter", onEnter);
      popup.removeEventListener("pointerleave", onLeave);
    };
  }, [restOnChecked]);

  return <span ref={ref} className="eulen-menu-highlight" aria-hidden="true" />;
}
