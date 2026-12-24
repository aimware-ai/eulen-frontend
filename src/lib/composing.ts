import type { KeyboardEvent } from "react";

/**
 * Whether a key belongs to an input method still composing a word (Arabic, Japanese…): it is choosing
 * or ending that word, never the field's own Enter or Escape. Safari reports the Enter that ends a
 * composition with `isComposing` false but key code 229.
 */
export function isComposing(event: KeyboardEvent): boolean {
  return event.nativeEvent.isComposing || event.keyCode === 229;
}
