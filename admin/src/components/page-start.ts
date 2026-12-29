/** Puts the keyboard at the page's start, so it is read out: its heading, or the page itself without one. */
export function toPageStart() {
  const start =
    document.querySelector<HTMLElement>("#main h1[tabindex], .eulen-thread-header-title") ??
    document.querySelector("main");
  start?.focus({ preventScroll: true });
}
