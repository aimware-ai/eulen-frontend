import { type ReactNode, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import "../../../components/thread-header/thread-header.css";

/**
 * The document's place in the workspace bar (37-writer-document-workspace.md §4.1): the bar is drawn by
 * the workspace's frame and the document by its route, so the frame draws an empty place and the
 * document fills it through a portal, keeping its own state and context. One place, since the workspace
 * has one bar.
 */
let place: HTMLElement | null = null;
const listeners = new Set<() => void>();

function setPlace(next: HTMLElement | null) {
  if (place === next) return;
  place = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The bar's place for the open document: the thread header's own row, so the bar reads as one. */
export function DocumentBarSlot() {
  return <div className="eulen-thread-header eulen-studio-bar" ref={setPlace} />;
}

/** Draws `children` in the bar's place, once the frame has drawn it. */
export function InBar({ children }: { children: ReactNode }) {
  const target = useSyncExternalStore(
    subscribe,
    () => place,
    () => null,
  );
  return target === null ? null : createPortal(children, target);
}
