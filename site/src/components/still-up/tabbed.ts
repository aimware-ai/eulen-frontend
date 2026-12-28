import { useEffect } from "react";

let tabbed = false;

/** Whether the visitor has moved by keyboard since the page opened. */
export function hasTabbed(): boolean {
  return tabbed;
}

/** Notes it from the start, before any scene that asks has its code. */
export function useTabbed(): void {
  useEffect(() => {
    const note = (event: KeyboardEvent) => {
      if (event.key === "Tab") tabbed = true;
    };
    window.addEventListener("keydown", note, true);
    return () => window.removeEventListener("keydown", note, true);
  }, []);
}
