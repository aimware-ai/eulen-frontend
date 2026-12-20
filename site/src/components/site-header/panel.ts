/**
 * When Product's panel is open (docs/design/38-site-structure.md §8), as a pure function of what the
 * visitor did, so the rules can be tested without a browser. The timing of `hover` and `leave` (an intent
 * delay, a grace delay) is the header's: an event arrives here once its delay has passed.
 */

export interface PanelState {
  open: boolean;
  /**
   * How it was opened: a pointer resting on Product opens it for as long as the pointer stays; a press
   * (a click, a tap, Enter or Space) opens it until it is pressed again or left.
   */
  by: "hover" | "press" | null;
}

export type PanelEvent =
  /** A fine pointer has rested on Product for the intent delay. */
  | { type: "hover" }
  /** Product was pressed. */
  | { type: "press" }
  /** The pointer left the bar and the panel and stayed away for the grace delay. */
  | { type: "leave" }
  /** Escape, focus leaving the header, a press outside it, or a link in it chosen. */
  | { type: "dismiss" };

export const CLOSED: PanelState = { open: false, by: null };

export function panelReducer(state: PanelState, event: PanelEvent): PanelState {
  if (event.type === "hover") return state.open ? state : { open: true, by: "hover" };
  if (event.type === "press") {
    // A press on a panel the pointer opened keeps it: the visitor reached for what they already see.
    if (state.open && state.by === "hover") return { open: true, by: "press" };
    return state.open ? CLOSED : { open: true, by: "press" };
  }
  // Left, or dismissed.
  return state.open ? CLOSED : state;
}
