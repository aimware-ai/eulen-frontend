import { createContext, use } from "react";

/**
 * Whether the Composer is narrower than 30 rem (20-chat.md §5.5): the controls in its bar then show
 * only their icons, keeping their names as accessible names and tooltips, so the bar fits one line at
 * 320 px without moving anything behind a menu (05-layout.md §1 item 5).
 */
export const ComposerCompactContext = createContext(false);

export function useComposerCompact(): boolean {
  return use(ComposerCompactContext);
}
