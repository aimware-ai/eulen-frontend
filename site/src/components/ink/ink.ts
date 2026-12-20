import { getStroke } from "perfect-freehand";

/**
 * The site's ink (docs/design/41-site-bridge-and-page.md §3, 42-site-scroll-path.md): hand-drawn lines
 * and shapes, smoothed through their points and inked by perfect-freehand, so their width eases as a
 * pen's does. Used by Home's drawings: the path down from the hero, the enzyme over the languages and
 * the closing's two lines.
 */

export type Point = readonly [number, number];

/**
 * A small, repeatable random stream (mulberry32): the drawings' irregularity, the same on every render,
 * so the pre-rendered page and the browser draw one line.
 */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * A centripetal Catmull-Rom curve through the points, sampled densely; it never loops between them.
 * Closed, it comes back round through the first point, as a shape drawn in one stroke does.
 */
export function spline(points: readonly Point[], closed = false): Point[] {
  const out: Point[] = [points[0]!];
  const first = points[0]!;
  const last = points[points.length - 1]!;
  const knots = closed ? [last, ...points, first, points[1] ?? first] : [first, ...points, last];
  for (let i = 1; i < knots.length - 2; i += 1) {
    const [p0, p1, p2, p3] = [knots[i - 1]!, knots[i]!, knots[i + 1]!, knots[i + 2]!];
    const dt = (a: Point, b: Point) => Math.max(1e-3, Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5);
    const t1 = dt(p0, p1);
    const t2 = t1 + dt(p1, p2);
    const t3 = t2 + dt(p2, p3);
    const steps = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2));
    for (let s = 1; s <= steps; s += 1) {
      const t = lerp(t1, t2, s / steps);
      const mix = (a: Point, b: Point, ta: number, tb: number): Point => {
        const w = tb === ta ? 0 : (t - ta) / (tb - ta);
        return [lerp(a[0], b[0], w), lerp(a[1], b[1], w)];
      };
      const a1 = mix(p0, p1, 0, t1);
      const a2 = mix(p1, p2, t1, t2);
      const a3 = mix(p2, p3, t2, t3);
      const b1 = mix(a1, a2, 0, t2);
      const b2 = mix(a2, a3, t1, t3);
      out.push(mix(b1, b2, t1, t2));
    }
  }
  return out;
}

/** The curve at an even spacing along its length. */
export function resample(points: readonly Point[], step: number): Point[] {
  const out: Point[] = [points[0]!];
  let carried = 0;
  for (let i = 1; i < points.length; i += 1) {
    const [ax, ay] = points[i - 1]!;
    const [bx, by] = points[i]!;
    const length = Math.hypot(bx - ax, by - ay);
    let along = step - carried;
    while (along <= length) {
      out.push([lerp(ax, bx, along / length), lerp(ay, by, along / length)]);
      along += step;
    }
    carried = length - (along - step);
  }
  const last = points[points.length - 1]!;
  const end = out[out.length - 1]!;
  if (end[0] !== last[0] || end[1] !== last[1]) out.push(last);
  return out;
}

export interface InkOptions {
  /** The pen's width, in pixels. */
  size: number;
  /** How far the stroke tapers at its start and end, in pixels. */
  taper: readonly [number, number];
  seed: number;
}

/** The points as an ink stroke: its outline as an SVG path, its width easing as a hand's pressure does. */
export function ink(points: readonly Point[], { size, taper, seed }: InkOptions): string {
  if (points.length < 2) return "";
  const random = seeded(seed);
  const drift = random() * Math.PI * 2;
  const input = points.map(([x, y], index) => [x, y, 0.5 + 0.14 * Math.sin(index / 9 + drift)]);
  const outline = getStroke(input, {
    size,
    thinning: 0.5,
    smoothing: 0.6,
    streamline: 0.3,
    simulatePressure: false,
    start: { taper: taper[0], cap: true },
    end: { taper: taper[1], cap: true },
    last: true,
  });
  return outlinePath(outline);
}

const f = (value: number) => (Math.round(value * 100) / 100).toString();

/** A closed outline as quadratic curves through its midpoints (perfect-freehand's own rendering). */
function outlinePath(outline: readonly (readonly number[])[]): string {
  if (outline.length < 4) return "";
  const at = (index: number) => outline[index]!;
  const mid = (a: readonly number[], b: readonly number[]) =>
    `${f((a[0]! + b[0]!) / 2)},${f((a[1]! + b[1]!) / 2)}`;
  let path = `M${f(at(0)[0]!)},${f(at(0)[1]!)} Q${f(at(1)[0]!)},${f(at(1)[1]!)} ${mid(at(1), at(2))} T`;
  for (let i = 2; i < outline.length - 1; i += 1) path += `${mid(at(i), at(i + 1))} `;
  return `${path}Z`;
}
