import { type RefObject, useEffect } from "react";

/**
 * Marks each of `selector`'s elements inside `root` whose content fits it (`data-fits`), and keeps the
 * mark true as either is resized (a window's width, the fonts arriving). A window fades its foot only
 * when what it holds runs past it, so a whole answer never reads as cut. Before the page's script runs
 * every window fades, as one that runs past would.
 */
export function useFitsMark(root: RefObject<HTMLElement | null>, selector: string): void {
  useEffect(() => {
    const section = root.current;
    if (section === null) return undefined;
    const boxes = [...section.querySelectorAll<HTMLElement>(selector)];
    let live = true;
    // A pixel of rounding between the two heights is not content running past.
    const mark = () => {
      if (!live) return;
      for (const box of boxes)
        box.toggleAttribute("data-fits", box.scrollHeight <= box.clientHeight + 1);
    };
    const observer = new ResizeObserver(mark);
    for (const box of boxes) {
      observer.observe(box);
      for (const child of box.children) observer.observe(child);
    }
    // Text set in a late-arriving face can change height without resizing what is observed.
    void document.fonts.ready.then(mark);
    return () => {
      live = false;
      observer.disconnect();
      for (const box of boxes) box.removeAttribute("data-fits");
    };
  }, [root, selector]);
}
