import { type RefObject, useEffect, useState } from "react";
import { type Box, doodleLines } from "./doodles";
import { ink } from "../ink/ink";

interface Drawing {
  width: number;
  height: number;
  arrow: { line: string; head: string };
  star: { line: string; star: string };
}

/**
 * The closing's two hand-drawn lines (docs/design/41-site-bridge-and-page.md §3), over the section in
 * its own pixels. They are drawn from the measured layout, so they wait for it: the pre-rendered page has
 * none, and they arrive with the page's scripts without moving anything (the drawing is out of flow).
 * Redrawn whenever a part changes size: a narrower window, a larger text size, the typeface arriving;
 * gone while the layout leaves them no room.
 * The parts are found in the section by their roles: Eulen, the heading, the lead, and the two actions,
 * marked `data-line-to`.
 */
export function ClosingLines({ root }: { root: RefObject<HTMLElement | null> }) {
  const [drawing, setDrawing] = useState<Drawing | null>(null);

  useEffect(() => {
    const section = root.current;
    if (section === null) return undefined;
    const eulen = section.querySelector(".home-closing-eulen");
    const heading = section.querySelector<HTMLElement>(".home-closing-heading");
    const lead = section.querySelector<HTMLElement>(".home-lead");
    const primary = section.querySelector<HTMLElement>('[data-line-to="arrow"]');
    const secondary = section.querySelector<HTMLElement>('[data-line-to="star"]');
    if (
      eulen === null ||
      heading === null ||
      lead === null ||
      primary === null ||
      secondary === null
    ) {
      return undefined;
    }

    const draw = () => {
      const base = section.getBoundingClientRect();
      const box = (node: Element): Box => {
        const rect = node.getBoundingClientRect();
        return {
          x: rect.left - base.left,
          y: rect.top - base.top,
          width: rect.width,
          height: rect.height,
        };
      };
      const top = box(heading);
      const bottom = box(lead);
      const x = Math.min(top.x, bottom.x);
      const y = Math.min(top.y, bottom.y);
      const text = {
        x,
        y,
        width: Math.max(top.x + top.width, bottom.x + bottom.width) - x,
        height: Math.max(top.y + top.height, bottom.y + bottom.height) - y,
      };
      const lines = doodleLines({
        eulen: box(eulen),
        text,
        primary: box(primary),
        secondary: box(secondary),
        left: 8 - base.left,
        right: document.documentElement.clientWidth - base.left - 8,
        primarySide: getComputedStyle(section).direction === "rtl" ? 1 : -1,
      });
      if (lines === null) {
        setDrawing(null);
        return;
      }
      setDrawing({
        width: base.width,
        height: base.height,
        arrow: {
          line: ink(lines.arrow.line, { size: 3.2, taper: [28, 4], seed: 5 }),
          head: ink(lines.arrow.head, { size: 3, taper: [3, 4], seed: 6 }),
        },
        star: {
          line: ink(lines.star.line, { size: 3.2, taper: [28, 16], seed: 7 }),
          star: ink(lines.star.star, { size: 2.8, taper: [2, 10], seed: 8 }),
        },
      });
    };

    const observer = new ResizeObserver(draw);
    for (const node of [section, eulen, heading, lead, primary, secondary]) observer.observe(node);
    return () => observer.disconnect();
  }, [root]);

  if (drawing === null) return null;
  return (
    <svg
      className="home-lines"
      viewBox={`0 0 ${drawing.width} ${drawing.height}`}
      aria-hidden="true"
      focusable="false"
    >
      <g className="home-line" data-line="arrow">
        <path d={drawing.arrow.line} />
        <path d={drawing.arrow.head} />
      </g>
      <g className="home-line" data-line="star">
        <path d={drawing.star.line} />
        <path d={drawing.star.star} />
      </g>
    </svg>
  );
}
