import { useEffect, useEffectEvent } from "react";

/** Apple's keyboards do this with ⌘; there, Ctrl+K belongs to the text field (delete to the line's end). */
const APPLE = /mac|iphone|ipad|ipod/i.test(navigator.platform);

/** The shortcut as its keycap shows it, and as `aria-keyshortcuts` names it. */
export const SEARCH_SHORTCUT = APPLE
  ? { shown: "⌘K", aria: "Meta+K" }
  : { shown: "Ctrl K", aria: "Control+K" };

/**
 * Ctrl+K, or ⌘K on Apple's keyboards, from anywhere in the workspace (20-chat.md §15, H8). By physical
 * key, so it is the same on an Arabic keyboard. Whoever has the key first keeps it: the Writer's page
 * takes it for a link, and an open dialog is finished or closed before the page behind it moves.
 */
export function useSearchShortcut(search: (() => void) | null): void {
  const run = useEffectEvent(() => search?.());
  const listening = search !== null;
  useEffect(() => {
    if (!listening) return undefined;
    const press = (event: KeyboardEvent) => {
      const mod = APPLE ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
      if (event.code !== "KeyK" || !mod || event.altKey || event.shiftKey) return;
      if (event.defaultPrevented || event.isComposing) return;
      const inDialog =
        event.target instanceof Element &&
        event.target.closest('[role="dialog"], [role="alertdialog"]') !== null;
      if (inDialog) return;
      // Browsers give the key to their own address bar otherwise.
      event.preventDefault();
      if (!event.repeat) run();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [listening]);
}
