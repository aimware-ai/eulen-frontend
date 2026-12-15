import { useEffectEvent, useLayoutEffect, useRef } from "react";
import { slideHighlight } from "./slide-highlight";

/**
 * The sliding highlight (docs/design/09-motion.md §4.10) over a set of options that each take focus
 * themselves (a calendar's days, a group of radio rows), rather than a Base UI menu, which marks its
 * own highlighted row (src/components/menu/SlidingHighlight.tsx).
 *
 * It goes to the option the student moved to last: under the pointer, or holding keyboard focus, so a
 * press with the mouse does not move it. Focus counts as the keyboard's when the browser shows it
 * (`:focus-visible`) or when a key was pressed among the options since the last press of the pointer:
 * Firefox does not show focus that a script moves after a key (the arrow keys moving through a grid)
 * when the focus before it came from a press. While the pointer
 * crosses the gaps between options, or an option it cannot take, it stays where it is. When the pointer
 * leaves, it goes back to the keyboard's option if focus is shown there, and otherwise fades out. An
 * option the pointer cannot take (unavailable) still takes it from the keyboard, so the reader sees
 * where focus is while it is announced as unavailable, as in the menus.
 *
 * Render it inside the element that holds the options; that element is positioned, and the surface's
 * stacking order and shape are the component's.
 */

export interface ItemHighlightProps {
  /** A selector for the options, inside the highlight's parent. */
  items: string;
  /** Whether the pointer can take the highlight to this option. Default: every option. */
  pointable?: (item: HTMLElement) => boolean;
  /** Attributes on the options whose change can move or tint the highlight. */
  attributes?: readonly string[];
  className?: string;
}

const NONE: readonly string[] = [];

function focusShown(element: Element): boolean {
  try {
    return element.matches(":focus-visible");
  } catch {
    // A browser without `:focus-visible` cannot tell keyboard focus from a press: it is not followed.
    return false;
  }
}

export function ItemHighlight({
  items,
  pointable,
  attributes = NONE,
  className,
}: ItemHighlightProps) {
  const ref = useRef<HTMLSpanElement>(null);
  // Read when the pointer moves, so a new function each render does not restart the highlight.
  const canPoint = useEffectEvent((option: HTMLElement) => pointable?.(option) !== false);

  useLayoutEffect(() => {
    const surface = ref.current;
    const container = surface?.parentElement;
    if (!surface || !container) return undefined;

    /** The option the student moved to last, and whether the keyboard took it there. */
    let active: HTMLElement | null = null;
    let byKeyboard = false;
    /** A key was pressed among the options since the pointer was last pressed. */
    let keyed = false;

    const keyboardFocus = (element: Element) => keyed || focusShown(element);

    const optionOf = (node: EventTarget | null): HTMLElement | null => {
      if (!(node instanceof Element)) return null;
      const option = node.closest<HTMLElement>(items);
      return option && container.contains(option) ? option : null;
    };

    /** The option holding focus, if the browser shows that focus. */
    const keyboardOption = (): HTMLElement | null => {
      const focused = document.activeElement;
      return focused && keyboardFocus(focused) ? optionOf(focused) : null;
    };

    const { update, stop } = slideHighlight(surface, container, {
      attributes,
      target: () => {
        // The option was replaced (a new month of days): the keyboard's focus has moved on with it.
        if (active && !active.isConnected) {
          active = byKeyboard ? keyboardOption() : null;
        }
        return active;
      },
    });

    const onPointerOver = (event: PointerEvent) => {
      const option = optionOf(event.target);
      // Between options, or over one it cannot take, it stays where it is.
      if (!option || !canPoint(option)) return;
      active = option;
      byKeyboard = false;
      update();
    };
    const onPointerLeave = () => {
      active = keyboardOption();
      byKeyboard = active !== null;
      update();
    };
    const onFocusIn = (event: FocusEvent) => {
      if (!(event.target instanceof Element) || !keyboardFocus(event.target)) return;
      const option = optionOf(event.target);
      if (!option) return;
      active = option;
      byKeyboard = true;
      update();
    };
    const onKeyDown = () => {
      keyed = true;
    };
    const onPointerDown = () => {
      keyed = false;
    };
    const onFocusOut = (event: FocusEvent) => {
      if (!byKeyboard) return;
      if (event.relatedTarget instanceof Node && container.contains(event.relatedTarget)) return;
      active = null;
      byKeyboard = false;
      update();
    };

    container.addEventListener("pointerover", onPointerOver);
    container.addEventListener("pointerleave", onPointerLeave);
    container.addEventListener("focusin", onFocusIn);
    container.addEventListener("focusout", onFocusOut);
    // Captured, so the key is known before the focus it moves arrives.
    container.addEventListener("keydown", onKeyDown, true);
    container.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      stop();
      container.removeEventListener("pointerover", onPointerOver);
      container.removeEventListener("pointerleave", onPointerLeave);
      container.removeEventListener("focusin", onFocusIn);
      container.removeEventListener("focusout", onFocusOut);
      container.removeEventListener("keydown", onKeyDown, true);
      container.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [items, attributes]);

  return (
    <span
      ref={ref}
      className={["eulen-highlight", className].filter(Boolean).join(" ")}
      aria-hidden="true"
    />
  );
}
