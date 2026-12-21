import { animate } from "motion";
import { type RefObject, useLayoutEffect } from "react";
import { prefersReducedMotion } from "../../lib/motion/reduced-motion";

/** `motion.dock` (09-motion.md §4.12), as Motion takes it: the rail's and the composer's one curve. */
const DOCK = { duration: 0.32, ease: [0, 0, 0.58, 1] as [number, number, number, number] };

type Controls = ReturnType<typeof animate>;

/**
 * Keeps the new chat's place (20-chat.md §4.2): writes its content's height to the chat as
 * `--chat-start-content`, which the conversation keeps while the shares above and below it centre the
 * new chat and the composer together. When that height changes (the ways to start
 * arrive, or leave), the layout takes the new height at once, so focus and scrolling meet the final places, and
 * what moved glides there from where it was drawn: the new chat by half the change one way, the
 * composer by half the other, on `motion.dock`. The first height never glides, a glide under way turns
 * from where it is, and with motion reduced the change is instant.
 */
export function useStartPlace(content: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const node = content.current;
    const place = node?.parentElement;
    const chat = node?.closest<HTMLElement>(".eulen-chat");
    if (!node || !place || !chat || typeof ResizeObserver === "undefined") return undefined;
    let height: number | null = null;
    const running = new Map<HTMLElement, Controls>();

    // Completed, not stopped: Motion writes a stopped glide's place back into the style on its next
    // frame, after it was cleared here, and the dock would stay drawn over the conversation. A completed
    // one ends at no offset, which is where every glide was going.
    const settle = (element: HTMLElement) => {
      running.get(element)?.complete();
      running.delete(element);
      element.style.removeProperty("transform");
    };

    const observer = new ResizeObserver((entries) => {
      const next = entries.at(-1)?.borderBoxSize[0]?.blockSize ?? node.offsetHeight;
      if (next === height) return;
      const dock = chat.querySelector<HTMLElement>(":scope > .eulen-workspace-dock");
      const moving = height !== null && !prefersReducedMotion() ? [place, dock] : [];
      // Where each is drawn now, a glide under way included, before the new height is laid out.
      const before = moving.map((element) => element?.getBoundingClientRect().top ?? 0);
      for (const element of moving) if (element) settle(element);
      height = next;
      chat.style.setProperty("--chat-start-content", `${next}px`);
      moving.forEach((element, index) => {
        if (!element) return;
        const shift = (before[index] ?? 0) - element.getBoundingClientRect().top;
        if (Math.abs(shift) < 0.5) return;
        const controls = animate(element, { y: [shift, 0] }, DOCK);
        running.set(element, controls);
        void controls.finished.then(() => {
          if (running.get(element) === controls) settle(element);
        });
      });
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      for (const element of running.keys()) settle(element);
    };
  }, [content]);
}
