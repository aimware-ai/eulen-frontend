import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { textControlIn } from "../field/Field";

/**
 * A textarea that grows with its text, line by line, between `rows` and `maxRows`, then scrolls
 * (docs/design/components/Textarea.md §Growing). Shared by the Textarea and the Composer, so a field
 * that grows does so the same way everywhere.
 *
 * It returns `shell`, the ref for the element that holds the textarea (`.eulen-text-field-control`
 * inside it), which holds its height while the textarea is measured, so the page never shortens for a
 * frame and jumps; and `fit`, to call when uncontrolled text changes (a controlled value re-renders).
 */
export interface GrowOptions {
  /** Whether it grows at all. Turning it off hands the height back to the textarea's `rows`. */
  enabled: boolean;
  /** Lines shown at rest, and the least it shrinks to. */
  rows: number;
  /** The most lines it grows to, never fewer than `rows`. */
  maxRows: number;
}

export function useGrowingTextarea({ enabled, rows, maxRows }: GrowOptions): {
  shell: RefObject<HTMLDivElement | null>;
  fit: () => void;
} {
  const shell = useRef<HTMLDivElement>(null);
  const minRows = Math.max(1, rows);
  const mostRows = Math.max(minRows, maxRows);

  const fit = useCallback(() => {
    const outer = shell.current;
    const element = textControlIn(outer);
    if (!enabled || !element || !outer) return;
    const style = getComputedStyle(element);
    const line = Number.parseFloat(style.lineHeight);
    const padding = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
    if (!Number.isFinite(line) || !Number.isFinite(padding)) return;
    const scrollTop = element.scrollTop;
    outer.style.minBlockSize = `${outer.offsetHeight}px`;
    element.style.blockSize = "0px";
    const content = element.scrollHeight;
    const least = minRows * line + padding;
    const most = mostRows * line + padding;
    element.style.blockSize = `${Math.min(Math.max(content, least), most)}px`;
    element.style.overflowY = content > most ? "auto" : "hidden";
    element.scrollTop = scrollTop;
    outer.style.minBlockSize = "";
  }, [enabled, minRows, mostRows]);

  // Measured before paint after every render: a render is how a new value, size or limit arrives.
  useLayoutEffect(() => {
    fit();
  });

  // And again when the width changes the wrapping, when the fonts arrive, and after a form reset.
  useEffect(() => {
    const element = textControlIn(shell.current);
    if (!enabled || !element) return undefined;
    let frame = 0;
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };
    let width = element.clientWidth;
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(() => {
            if (element.clientWidth === width) return;
            width = element.clientWidth;
            later();
          });
    observer?.observe(element);
    const form = element.form;
    form?.addEventListener("reset", later);
    // Not every environment has the font loading API (jsdom has none).
    if ("fonts" in document) void document.fonts.ready.then(later);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      form?.removeEventListener("reset", later);
    };
  }, [enabled, fit]);

  // Turning growth off hands the height back to `rows`.
  useEffect(() => {
    const element = textControlIn(shell.current);
    if (enabled || !element) return;
    element.style.blockSize = "";
    element.style.overflowY = "";
  }, [enabled]);

  return { shell, fit };
}
