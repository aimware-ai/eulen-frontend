import type { ReactNode } from "react";
import "./kbd.css";

export interface KbdProps {
  /** The key as it is printed on a keyboard: "Space", "Enter", "1", "Esc". */
  children: ReactNode;
  className?: string | undefined;
}

/**
 * A keycap showing a control's shortcut (docs/design/components/Kbd.md). Decorative to assistive
 * technology: the shortcut itself is announced from the control's `aria-keyshortcuts`, so a screen reader
 * hears it once, in its own words. Hidden where nothing can press it: a touch screen with no hover.
 */
export function Kbd({ children, className }: KbdProps) {
  return (
    <kbd
      className={className === undefined ? "eulen-kbd" : `eulen-kbd ${className}`}
      aria-hidden="true"
    >
      {children}
    </kbd>
  );
}
