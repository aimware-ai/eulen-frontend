import { useLayoutEffect, useRef } from "react";

/**
 * The surface under a segmented row's chosen segment (docs/design/components/Dropdown.md §Segmented
 * row). It travels to the new choice on `motion.toggle`; the first placement, and any change of the
 * row's size, is instant. Render it as the first child of `.eulen-menu-segments`.
 */
export function SegmentIndicator() {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const indicator = ref.current;
    const track = indicator?.parentElement;
    if (!indicator || !track) return undefined;
    let placed = false;
    /** Where the indicator was last put, so a resize report that moved nothing is ignored. */
    let placedAt = "";

    const place = (instant: boolean) => {
      const chosen = track.querySelector<HTMLElement>(".eulen-menu-segment[data-checked]");
      if (!chosen) {
        indicator.removeAttribute("data-visible");
        placedAt = "";
        return;
      }
      const at = `${chosen.offsetLeft} ${chosen.offsetTop} ${chosen.offsetWidth} ${chosen.offsetHeight}`;
      if (at === placedAt) return;
      placedAt = at;
      indicator.toggleAttribute("data-instant", instant || !placed);
      // The track is the segments' offset parent, so offsets are already relative to it.
      indicator.style.translate = `${chosen.offsetLeft}px ${chosen.offsetTop}px`;
      indicator.style.width = `${chosen.offsetWidth}px`;
      indicator.style.height = `${chosen.offsetHeight}px`;
      indicator.toggleAttribute("data-visible", true);
      placed = true;
    };

    place(true);
    const observer = new MutationObserver(() => place(false));
    observer.observe(track, { subtree: true, attributes: true, attributeFilter: ["data-checked"] });
    const resize =
      typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => place(true));
    resize?.observe(track);
    return () => {
      observer.disconnect();
      resize?.disconnect();
    };
  }, []);

  return <span ref={ref} className="eulen-menu-segment-indicator" aria-hidden="true" />;
}
