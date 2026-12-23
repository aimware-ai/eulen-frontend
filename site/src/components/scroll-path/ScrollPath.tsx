import { type ReactNode, useEffect, useRef, useState } from "react";
import { cancelFrame, frame } from "motion";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import { ink } from "../ink/ink";
import { type Note, drawnStrokes } from "./notes";
import { measureNotes } from "./notes-layout";
import { type Box, type Row, type ScrollPath, drawnCount, scrollPath } from "./path";
import "./scroll-path.css";

interface Drawing {
  width: number;
  height: number;
  line: ScrollPath;
  /** The pen's width: thicker than the page's other doodles, a little thinner on a narrow screen. */
  size: number;
  /** The student's marks on the windows, drawn as the line passes them (notes.ts). */
  notes: Note[];
}

/** The marks' pen: a ballpoint beside the line's thick nib. */
const NOTE_SIZE = 2.6;

const SVG = "http://www.w3.org/2000/svg";

/** Where the pen is while the page scrolls: this far down the screen. */
const PEN_AT = 0.62;

/**
 * The path down from the hero (docs/design/42-site-scroll-path.md), around the hero and Moments it is
 * drawn over. The line is measured from their layout (the hero's showcase, Moments' opening words, each
 * moment's words and window) and redrawn when any of them changes size. It draws itself as the page
 * scrolls, its pen a little below the middle of the screen, and stops for good at its arrow; scrolling
 * back undraws it. With motion reduced it is simply there, whole. It is decorative and hidden.
 */
export function ScrollPathScope({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  return (
    <div className="scroll-path-scope" ref={root}>
      {children}
      <ScrollPathLine root={root} />
    </div>
  );
}

function ScrollPathLine({ root }: { root: { current: HTMLDivElement | null } }) {
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const stroke = useRef<SVGPathElement>(null);
  const arrow = useRef<SVGPathElement>(null);
  const marks = useRef<SVGGElement>(null);
  const reduced = useReducedMotion();

  // The line, from the layout.
  useEffect(() => {
    const scope = root.current;
    if (scope === null) return undefined;
    const hero = scope.querySelector(".site-hero");
    const showcase = scope.querySelector(".hero-showcase");
    const head = scope.querySelector(".moments-head");
    const moments = [...scope.querySelectorAll(".moment")];
    const parts = moments.map((moment) => ({
      moment,
      words: moment.querySelector(".moment-words"),
      window: moment.querySelector(".moment-window"),
    }));
    if (
      hero === null ||
      showcase === null ||
      head === null ||
      parts.some((part) => part.words === null || part.window === null)
    ) {
      return undefined;
    }

    const measure = () => {
      const base = scope.getBoundingClientRect();
      const box = (node: Element): Box => {
        const rect = node.getBoundingClientRect();
        return {
          x: rect.left - base.left,
          y: rect.top - base.top,
          width: rect.width,
          height: rect.height,
        };
      };
      const ltr = getComputedStyle(scope).direction !== "rtl";
      const endSide = ltr ? 1 : -1;
      const rows: Row[] = parts.map(({ moment, words, window }) => ({
        words: box(words!),
        window: box(window!),
        side: (moment.getAttribute("data-side") === "end") === ltr ? 1 : -1,
      }));
      const heroBox = box(hero);
      const chat = box(showcase);
      const left = 6 - base.left;
      const right = document.documentElement.clientWidth - base.left - 6;
      const chatEnd = endSide > 0 ? chat.x + chat.width : chat.x;
      const room = endSide > 0 ? right - chatEnd : chatEnd - left;
      const line = scrollPath({
        start: [chatEnd + endSide * Math.min(100, room * 0.45), heroBox.y + heroBox.height - 22],
        head: box(head),
        rows,
        endSide,
        left,
        right,
      });
      setDrawing(
        line === null
          ? null
          : {
              width: base.width,
              height: base.height,
              line,
              size: Math.min(7.5, Math.max(5, base.width / 190)),
              notes: measureNotes(scope, box, line, ltr),
            },
      );
    };

    const observer = new ResizeObserver(measure);
    observer.observe(scope);
    observer.observe(showcase);
    observer.observe(head);
    for (const { words, window } of parts) {
      observer.observe(words!);
      observer.observe(window!);
    }
    // What the marks are measured from can move inside a window of fixed size: an answer laid out
    // once its text is ready, a line rewrapped once the typeface has loaded.
    for (const target of scope.querySelectorAll(".moment-window-stage > *"))
      observer.observe(target);
    return () => observer.disconnect();
  }, [root]);

  // The pen, from the scroll.
  useEffect(() => {
    const scope = root.current;
    const path = stroke.current;
    const tip = arrow.current;
    const group = marks.current;
    if (drawing === null || scope === null || path === null || tip === null || group === null) {
      return undefined;
    }
    const { line, size, notes } = drawing;
    const elements = notes.map((note) =>
      note.strokes.map(() => group.appendChild(document.createElementNS(SVG, "path"))),
    );
    const drawn = notes.map(() => -1);
    const mark = (reading: number) => {
      notes.forEach((note, index) => {
        const shown = drawnStrokes(note, reading);
        const count = shown.reduce((sum, run) => sum + run.length, 0);
        if (count === drawn[index]) return;
        drawn[index] = count;
        elements[index]!.forEach((element, part) => {
          const points = shown[part] ?? [];
          const full = note.strokes[part]!;
          // A dab, like a period, is too short to taper: it would taper away to nothing.
          const taper: [number, number] =
            full.length < 12 ? [0, 0] : [6, points.length === full.length ? 3 : 1];
          element.setAttribute(
            "d",
            ink(points, { size: NOTE_SIZE, taper, seed: 60 + index * 7 + part }),
          );
        });
      });
    };
    const clear = () => {
      for (const element of elements.flat()) element.remove();
    };
    const total = line.line.length;
    const headPath = ink(line.head, { size: size * 0.9, taper: [4, 6], seed: 52 });
    const pen = (count: number) =>
      ink(line.line.slice(0, count), { size, taper: [40, count < total ? 18 : 6], seed: 51 });
    const finish = line.keys[total - 1]! + 24;

    if (reduced) {
      path.setAttribute("d", pen(total));
      tip.setAttribute("d", headPath);
      mark(Number.POSITIVE_INFINITY);
      return clear;
    }

    let reading = 0;
    let inked = -1;
    const read = () => {
      reading = -scope.getBoundingClientRect().top + window.innerHeight * PEN_AT;
    };
    const render = () => {
      const count = drawnCount(line.keys, reading);
      if (count !== inked) {
        inked = count;
        path.setAttribute("d", count < 2 ? "" : pen(count));
      }
      tip.setAttribute("d", count >= total && reading >= finish ? headPath : "");
      mark(reading);
    };
    const update = () => {
      frame.read(read);
      frame.render(render);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      cancelFrame(read);
      cancelFrame(render);
      clear();
    };
  }, [drawing, reduced, root]);

  const viewBox = drawing === null ? undefined : `0 0 ${drawing.width} ${drawing.height}`;
  return (
    <>
      <svg className="scroll-path" viewBox={viewBox} aria-hidden="true" focusable="false">
        <path ref={stroke} />
        <path ref={arrow} />
      </svg>
      {/* The marks lie over the windows they annotate, unlike the line, which passes under them. */}
      <svg className="scroll-notes" viewBox={viewBox} aria-hidden="true" focusable="false">
        <g ref={marks} />
      </svg>
    </>
  );
}
