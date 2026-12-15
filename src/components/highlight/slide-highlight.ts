import "./highlight.css";

/**
 * The sliding highlight, Eulen's standard for a highlight moving across a set of sibling options
 * (docs/design/09-motion.md §4.10). One surface, drawn under the options, glides to the option the
 * pointer or the keyboard is on.
 *
 * This is the part every highlight shares: where the surface is put and how it gets there. What it
 * follows is the caller's (`target`): the menus follow Base UI's `data-highlighted`
 * (src/components/menu/SlidingHighlight.tsx); sets of focusable options follow the pointer and the
 * keyboard focus (ItemHighlight.tsx).
 *
 * - The first placement fades in where it lands; every later one glides there from where it was.
 * - With nowhere to go, it fades out where it is, and the next option is reached from there.
 * - The container changing size moves it at once, without gliding.
 * - It takes the `data-variant` of the option it is on, for a tint of its own.
 */

/** Where the highlight belongs: an option, `"hold"` to stay where it is, or `null` to fade out. */
export type HighlightTarget = HTMLElement | null | "hold";

export interface SlideHighlightOptions {
  target: (state: {
    /** The pointer is inside the container. */
    pointerInside: boolean;
    /** The option the highlight is on, if any. */
    current: HTMLElement | null;
  }) => HighlightTarget;
  /** Attributes whose change, anywhere in the container, can move the highlight. */
  attributes: readonly string[];
}

/** The option's offset inside `container`, unaffected by transforms (a popup's opening scale). */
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

/**
 * Drives `surface`, an absolutely placed child of `container`, until `stop` is called. `update` places
 * it again, for callers whose target changes on events the container's attributes do not show.
 */
export function slideHighlight(
  surface: HTMLElement,
  container: HTMLElement,
  { target, attributes }: SlideHighlightOptions,
): { update: () => void; stop: () => void } {
  let current: HTMLElement | null = null;
  let placed = false;
  /** Where the surface was last put, to tell a real move from a resize report that changed nothing. */
  let placedAt = "";
  let pointerInside = false;

  const geometry = (option: HTMLElement) => {
    const { x, y } = offsetWithin(option, container);
    return { x, y, width: option.offsetWidth, height: option.offsetHeight };
  };

  // Written only when it changes: the surface sits inside the container it observes.
  const tint = (option: HTMLElement) => {
    const variant = option.dataset.variant;
    if (variant === surface.dataset.variant) return;
    if (variant) surface.dataset.variant = variant;
    else delete surface.dataset.variant;
  };

  const place = (option: HTMLElement, instant: boolean) => {
    const { x, y, width, height } = geometry(option);
    surface.toggleAttribute("data-instant", instant);
    surface.style.translate = `${x}px ${y}px`;
    surface.style.width = `${width}px`;
    surface.style.height = `${height}px`;
    placedAt = `${x} ${y} ${width} ${height}`;
    tint(option);
    surface.toggleAttribute("data-visible", true);
    current = option;
    placed = true;
  };

  const update = () => {
    const next = target({ pointerInside, current });
    if (next === "hold") return;
    if (next === null) {
      surface.removeAttribute("data-visible");
      current = null;
      return;
    }
    if (next === current && surface.hasAttribute("data-visible")) {
      tint(next);
      return;
    }
    // The first placement fades in where it is; later ones glide.
    place(next, !placed);
  };

  // The container changing size (a width that follows the trigger, a font loading) moves the option:
  // the surface follows at once, without gliding. A report that changed nothing for the option (the
  // one a ResizeObserver sends when observing starts, which can arrive late) leaves a glide running.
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
  // The surface's own attributes (its tint, its visibility) never move it.
  const observer = new MutationObserver((records) => {
    if (records.some((record) => record.target !== surface)) update();
  });
  observer.observe(container, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: [...attributes],
  });
  const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(follow);
  resize?.observe(container);
  container.addEventListener("pointerenter", onEnter);
  container.addEventListener("pointerleave", onLeave);
  return {
    update,
    stop: () => {
      observer.disconnect();
      resize?.disconnect();
      container.removeEventListener("pointerenter", onEnter);
      container.removeEventListener("pointerleave", onLeave);
    },
  };
}
