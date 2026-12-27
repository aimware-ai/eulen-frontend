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
 *
 * Nothing moves under a press: from a pointer going down in the chat until it is let go, a change waits
 * and a glide under way holds, so what was pressed is still under the pointer and gets its click.
 */
export function useStartPlace(content: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const node = content.current;
    const place = node?.parentElement;
    const chat = node?.closest<HTMLElement>(".eulen-chat");
    if (!node || !place || !chat || typeof ResizeObserver === "undefined") return undefined;
    let height: number | null = null;
    const running = new Map<HTMLElement, Controls>();
    const pressed = new Set<number>();
    let resuming = 0;
    let waiting: number | null = null;

    // Completed, not stopped: Motion writes a stopped glide's place back into the style on its next
    // frame, after it was cleared here, and the dock would stay drawn over the conversation. A completed
    // one ends at no offset, which is where every glide was going.
    const settle = (element: HTMLElement) => {
      running.get(element)?.complete();
      running.delete(element);
      element.style.removeProperty("transform");
    };

    const take = (next: number) => {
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
    };

    const observer = new ResizeObserver((entries) => {
      const next = entries.at(-1)?.borderBoxSize[0]?.blockSize ?? node.offsetHeight;
      if (pressed.size > 0) waiting = next;
      else take(next);
    });
    observer.observe(node);

    const press = (event: PointerEvent) => {
      // Only a press that ends in a click: a menu's button may never say it was let go.
      if (event.button !== 0) return;
      pressed.add(event.pointerId);
      cancelAnimationFrame(resuming);
      for (const controls of running.values()) controls.pause();
    };
    // The click follows the release at once; what waited goes on in the next frame, after it.
    const resume = () => {
      resuming = requestAnimationFrame(() => {
        for (const controls of running.values()) controls.play();
        if (waiting !== null) take(waiting);
        waiting = null;
      });
    };
    const release = (event: PointerEvent) => {
      if (pressed.delete(event.pointerId) && pressed.size === 0) resume();
    };
    // A menu opened by the press, or the window left during it, can keep the release from arriving.
    const abandon = () => {
      if (pressed.size === 0) return;
      pressed.clear();
      resume();
    };
    chat.addEventListener("pointerdown", press);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("contextmenu", abandon);
    window.addEventListener("blur", abandon);
    return () => {
      observer.disconnect();
      chat.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("contextmenu", abandon);
      window.removeEventListener("blur", abandon);
      cancelAnimationFrame(resuming);
      for (const element of running.keys()) settle(element);
    };
  }, [content]);
}
