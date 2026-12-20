import type { MouseEvent } from "react";

/** A click the browser should handle itself: a new tab or window, a download, another button. */
function modified(event: MouseEvent): boolean {
  return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

/**
 * The place on this very page a chosen link leads to (one of Home's moments, its demonstration), by its
 * id, or `null` for a link to another page or a click the browser keeps.
 */
export function samePagePlace(link: HTMLAnchorElement, event: MouseEvent): string | null {
  if (modified(event) || link.hash === "") return null;
  const here = window.location;
  if (link.origin !== here.origin || link.pathname !== here.pathname) return null;
  const id = decodeURIComponent(link.hash.slice(1));
  return document.getElementById(id) === null ? null : id;
}

/**
 * Takes the visitor to a place on this page, as following its link would, then moves focus to its
 * heading (docs/design/38-site-structure.md §8), so a screen reader says where they now are; a place
 * with no heading takes the focus itself. Focusable by script only, never by Tab.
 */
export function focusPlace(id: string): void {
  const place = document.getElementById(id);
  if (place === null) return;
  // Following the link to where the page already is would not move it: bring the place back into view.
  if (window.location.hash === `#${id}`) place.scrollIntoView();
  else window.location.hash = id;
  const target = place.querySelector<HTMLElement>("h1, h2, h3, h4") ?? place;
  if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
}

/**
 * The other language's link keeps the visitor's place: the query and the fragment go with it
 * (docs/design/38-site-structure.md §3), which the pre-rendered page cannot know.
 */
export function keepPlace(event: MouseEvent<HTMLAnchorElement>): void {
  if (modified(event)) return;
  const link = event.currentTarget;
  link.search = window.location.search;
  link.hash = window.location.hash;
}
