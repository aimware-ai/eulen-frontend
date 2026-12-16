import { createContext, use } from "react";

/**
 * Whether the Composer's bar shows its controls' icons only (20-chat.md §5.5): where their words would
 * wrap the bar, and always under 30 rem. They keep their names as accessible names and tooltips, so the
 * bar stays one line down to 320 px without moving anything behind a menu (05-layout.md §1 item 5).
 */
export const ComposerCompactContext = createContext(false);

export function useComposerCompact(): boolean {
  return use(ComposerCompactContext);
}
