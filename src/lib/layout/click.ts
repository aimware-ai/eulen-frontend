import type { MouseEvent } from "react";

/**
 * Whether a click on a link follows it in this page: the primary button with no modifier. A click
 * that opens the link in another tab or window (Ctrl, Cmd, Shift or the middle button) leaves this
 * page as it is, so nothing here should react as though it navigated: no sound, no sheet closing.
 */
export function isPlainClick(event: MouseEvent): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}
