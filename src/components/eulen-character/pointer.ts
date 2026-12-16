/**
 * Where the student's pointer is, for every character on the page from one set of listeners
 * (docs/design/17-character.md §6). With a mouse or a pen the character follows the pointer while it
 * is over the page; a touch has no pointer to follow, so a tap is a brief point of interest the
 * character glances at, and then lets go. Listeners exist only while a character listens.
 */

export interface PointerPoint {
  /** In CSS pixels, from the viewport's left and top. */
  x: number;
  y: number;
}

type Listener = () => void;

/** How long a tap holds the character's glance. */
export const TAP_GLANCE_MS = 1_400;

const listeners = new Set<Listener>();
let point: PointerPoint | null = null;
let release: ReturnType<typeof setTimeout> | undefined;

function notify() {
  for (const listener of listeners) listener();
}

function onMove(event: PointerEvent) {
  // A touch's moves are scrolls and drags, not something to look at.
  if (event.pointerType === "touch") return;
  point = { x: event.clientX, y: event.clientY };
  notify();
}

function onDown(event: PointerEvent) {
  point = { x: event.clientX, y: event.clientY };
  clearTimeout(release);
  if (event.pointerType === "touch") {
    release = setTimeout(() => {
      point = null;
      notify();
    }, TAP_GLANCE_MS);
  }
  notify();
}

function onLeave(event: PointerEvent | FocusEvent) {
  // `pointerout` with no element to go to: the pointer left the window.
  if ("relatedTarget" in event && event.type === "pointerout" && event.relatedTarget !== null)
    return;
  point = null;
  notify();
}

function attach() {
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onDown, { passive: true });
  document.addEventListener("pointerout", onLeave, { passive: true });
  window.addEventListener("blur", onLeave);
}

function detach() {
  window.removeEventListener("pointermove", onMove);
  window.removeEventListener("pointerdown", onDown);
  document.removeEventListener("pointerout", onLeave);
  window.removeEventListener("blur", onLeave);
  clearTimeout(release);
  point = null;
}

/** The pointer's last place over the page, or null when there is none to look at. */
export function pointerPoint(): PointerPoint | null {
  return point;
}

/** Calls `listener` whenever the pointer moves, taps or leaves; returns the way to stop. */
export function subscribePointer(listener: Listener): () => void {
  if (listeners.size === 0) attach();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) detach();
  };
}
