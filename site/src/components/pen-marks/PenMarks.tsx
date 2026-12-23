import { type RefObject, useEffect } from "react";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import { ink } from "../ink/ink";
import type { Box } from "../scroll-path/path";
import type { Strokes } from "../scroll-path/notes";
import { MARK_KINDS, type MarkKind, markStrokes, type NumeralScript } from "./marks";
import "./pen-marks.css";

/*
 * The site pages' pen marks, drawn over a page in its own pixels (docs/design/48-site-about.md §3,
 * 49-site-institutions.md §3). Each element that carries one names it, `data-mark` (a kind in
 * marks.ts; a numeral also names its digit, `data-mark-digit`, and is written in the digits of the
 * element's language), and when it is drawn, `data-mark-when`:
 * - "seen" (the default): drawn once, the first time it is well in view, its strokes in order as a pen
 *   draws them, after `data-mark-delay` milliseconds;
 * - "hover": drawn while the pointer is over the element, or keyboard focus is on or in it, and undrawn,
 *   faster, when it leaves; `data-mark-trigger` names an enclosing element (by selector) to listen on
 *   instead, so a card's whole surface can draw a mark on one part of it (Pricing's prices).
 * Measured from the layout, so the pre-rendered page has none, and redrawn whenever a part changes
 * size. Marks that arrive after the page opens (Pricing's, with its prices) are found as they come, and
 * a mark whose element leaves the page goes with it. With motion reduced, a seen mark is there from the start and a hover mark appears whole.
 * Decorative: hidden from assistive technology, and the pointer passes through.
 */

const SVG = "http://www.w3.org/2000/svg";

/** A ballpoint's width, as Moments' marks (42-site-scroll-path.md §5). */
const PEN = 2.6;

/** How long a pen takes over a mark, and to lift one off again, in milliseconds. */
const DRAW_MS = 720;
const UNDRAW_MS = 240;

interface Mark {
  element: HTMLElement;
  kind: MarkKind;
  hover: boolean;
  digit: number;
  script: NumeralScript;
  delay: number;
  seed: number;
  strokes: Strokes;
  group: SVGGElement;
  paths: SVGPathElement[];
  /** How much of it is drawn, 0 to 1. */
  shown: number;
  /** The points drawn at the last paint, so an unchanged frame writes nothing. */
  painted: number;
  frame: number;
  timer: number;
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;

function isKind(value: string | undefined): value is MarkKind {
  return MARK_KINDS.some((kind) => kind === value);
}

/**
 * The attributes that give an element its pen mark: what it is, when it is drawn, after how long, and,
 * for a numeral, its digit.
 */
export function penMark(
  kind: MarkKind,
  {
    when = "seen",
    delay = 0,
    digit,
    trigger,
  }: {
    when?: "seen" | "hover" | undefined;
    delay?: number;
    digit?: number;
    /** For a hover mark: the nearest enclosing element, by selector, whose hover or focus draws it. */
    trigger?: string;
  } = {},
): Record<string, string> {
  return {
    "data-mark": kind,
    ...(when === "hover" ? { "data-mark-when": "hover" } : {}),
    ...(delay > 0 ? { "data-mark-delay": String(delay) } : {}),
    ...(digit === undefined ? {} : { "data-mark-digit": String(digit) }),
    ...(trigger === undefined ? {} : { "data-mark-trigger": trigger }),
  };
}

/** Whether the pointer is over `element`, or keyboard focus is on it or inside it. */
function engaged(element: Element): boolean {
  if (element.matches(":hover")) return true;
  const focused = document.activeElement;
  return focused !== null && element.contains(focused) && focused.matches(":focus-visible");
}

export function PenMarks({ root }: { root: RefObject<HTMLElement | null> }) {
  const reduced = useReducedMotion();

  useEffect(() => {
    const page = root.current;
    if (page === null) return undefined;
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "pen-marks");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    // Its view box is the page's own size, so one unit is one pixel; never scaled to fit.
    svg.setAttribute("preserveAspectRatio", "none");
    page.append(svg);

    const marks = new Map<Element, Mark & { release: () => void }>();

    const paint = (mark: Mark) => {
      const total = mark.strokes.reduce((sum, stroke) => sum + stroke.length, 0);
      let left = Math.round(mark.shown * total);
      if (left === mark.painted) return;
      mark.painted = left;
      mark.strokes.forEach((stroke, part) => {
        const points = stroke.slice(0, Math.max(0, left));
        left -= stroke.length;
        // A stroke still being drawn keeps its pen down at its end: no taper there yet.
        const taper: [number, number] = [6, points.length === stroke.length ? 3 : 1];
        mark.paths[part]!.setAttribute(
          "d",
          ink(points, { size: PEN, taper, seed: mark.seed + part }),
        );
      });
    };

    const measure = () => {
      const base = page.getBoundingClientRect();
      svg.setAttribute("viewBox", `0 0 ${base.width} ${base.height}`);
      const forward = getComputedStyle(page).direction === "rtl" ? -1 : 1;
      const local = (rect: DOMRect): Box => ({
        x: rect.left - base.left,
        y: rect.top - base.top,
        width: rect.width,
        height: rect.height,
      });
      for (const mark of marks.values()) {
        const box = local(mark.element.getBoundingClientRect());
        const lines = [...mark.element.getClientRects()].map(local);
        mark.strokes = markStrokes({
          kind: mark.kind,
          box,
          lines,
          forward,
          seed: mark.seed,
          digit: mark.digit,
          script: mark.script,
        });
        while (mark.paths.length < mark.strokes.length) {
          mark.paths.push(mark.group.appendChild(document.createElementNS(SVG, "path")));
        }
        while (mark.paths.length > mark.strokes.length) mark.paths.pop()!.remove();
        mark.painted = -1;
        paint(mark);
      }
    };

    /** Draws or lifts a mark to `to` over `duration`, from wherever it is now. */
    const move = (mark: Mark, to: number, duration: number) => {
      cancelAnimationFrame(mark.frame);
      if (reduced || duration === 0) {
        mark.shown = to;
        paint(mark);
        return;
      }
      const from = mark.shown;
      const span = Math.abs(to - from) * duration;
      if (span === 0) return;
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / span);
        mark.shown = from + (to - from) * (to > from ? easeOut(t) : t);
        paint(mark);
        if (t < 1) mark.frame = requestAnimationFrame(step);
      };
      mark.frame = requestAnimationFrame(step);
    };

    const resize = new ResizeObserver(measure);
    resize.observe(page);

    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          seen.unobserve(entry.target);
          const mark = marks.get(entry.target);
          if (mark === undefined) continue;
          mark.timer = window.setTimeout(() => move(mark, 1, DRAW_MS), reduced ? 0 : mark.delay);
        }
      },
      { threshold: 0.6 },
    );

    /** Starts drawing a mark: watched until seen, or listening on whatever draws it under the pointer. */
    const start = (mark: Mark): (() => void) => {
      resize.observe(mark.element);
      if (!mark.hover) {
        if (reduced) mark.shown = 1;
        else seen.observe(mark.element);
        return () => {
          seen.unobserve(mark.element);
          resize.unobserve(mark.element);
        };
      }
      const selector = mark.element.dataset.markTrigger;
      const trigger =
        (selector === undefined ? null : mark.element.closest(selector)) ?? mark.element;
      const draw = () => move(mark, 1, DRAW_MS * 0.6);
      const lift = () => {
        if (engaged(trigger)) return;
        move(mark, 0, UNDRAW_MS);
      };
      const events = [
        ["pointerenter", draw],
        ["focusin", draw],
        ["pointerleave", lift],
        ["focusout", lift],
      ] as const;
      for (const [name, handler] of events) trigger.addEventListener(name, handler);
      if (engaged(trigger)) draw();
      return () => {
        for (const [name, handler] of events) trigger.removeEventListener(name, handler);
        resize.unobserve(mark.element);
      };
    };

    /**
     * Finds the page's marks: new ones begin, and those whose element has left the page end with it. A
     * page's parts can arrive after it opens (Pricing's prices), so this runs again on every change.
     */
    const scan = () => {
      const present = [...page.querySelectorAll<HTMLElement>("[data-mark]")];
      for (const [element, mark] of marks) {
        if (present.includes(mark.element) && mark.element.dataset.mark === mark.kind) continue;
        mark.release();
        cancelAnimationFrame(mark.frame);
        window.clearTimeout(mark.timer);
        mark.group.remove();
        marks.delete(element);
      }
      present.forEach((element, index) => {
        const kind = element.dataset.mark;
        if (marks.has(element) || !isKind(kind)) return;
        const group = svg.appendChild(document.createElementNS(SVG, "g"));
        group.setAttribute("data-kind", kind);
        const mark: Mark = {
          element,
          kind,
          hover: element.dataset.markWhen === "hover",
          digit: Number(element.dataset.markDigit ?? 1),
          script: element.closest("[lang]")?.getAttribute("lang")?.startsWith("ar")
            ? "arabic"
            : "latin",
          delay: Number(element.dataset.markDelay ?? 0),
          seed: 101 + index * 13,
          strokes: [],
          group,
          paths: [],
          shown: 0,
          painted: -1,
          frame: 0,
          timer: 0,
        };
        marks.set(element, { ...mark, release: () => undefined });
        const tracked = marks.get(element)!;
        tracked.release = start(tracked);
      });
    };

    scan();
    measure();
    const changes = new MutationObserver((records) => {
      // The drawing's own paths change on every frame; only the page's parts matter here.
      if (records.every((record) => svg.contains(record.target))) return;
      scan();
      measure();
    });
    changes.observe(page, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-mark"],
    });

    return () => {
      changes.disconnect();
      resize.disconnect();
      seen.disconnect();
      for (const mark of marks.values()) {
        mark.release();
        cancelAnimationFrame(mark.frame);
        window.clearTimeout(mark.timer);
      }
      svg.remove();
    };
  }, [root, reduced]);

  return null;
}
