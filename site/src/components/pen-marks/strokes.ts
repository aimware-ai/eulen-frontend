import { type Point, lerp, resample, seeded, spline } from "../ink/ink";

/*
 * The strokes a student's pen makes: a wavy ring, a double underline, a brace. Each is a few hand
 * strokes, built in the drawing's pixels from measured boxes; their irregularity is seeded, so every
 * visit draws the same marks.
 */

/** A part of the page, measured in the drawing's pixels. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** One mark: its strokes in drawing order, each a run of points a pen follows. */
export type Strokes = Point[][];

/** Spacing of a mark's points, in pixels: finer than the path's, as the marks are small. */
const STEP = 2;

const smooth = (knots: readonly Point[]) => resample(spline(knots), STEP);

/**
 * A ring drawn round a box in one quick stroke: a little more than once round, its radius wavering, so
 * its ends overlap and miss each other as a hand's do.
 */
export function ring(box: Box, seed: number): Strokes {
  const random = seeded(seed);
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const rx = box.width / 2 + Math.max(10, box.height * 0.35);
  const ry = box.height / 2 + Math.max(8, box.height * 0.3);
  const from = -Math.PI * 0.62;
  const sweep = Math.PI * 2 * 1.13;
  const phase = random() * Math.PI * 2;
  const knots: Point[] = [];
  const count = 15;
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const angle = from + sweep * t;
    const waver = 1 + 0.06 * Math.sin(angle * 3 + phase) + (random() - 0.5) * 0.05;
    // The second time round runs a little wide, so the ends do not close.
    const grow = 1 + 0.09 * t;
    knots.push([
      cx + Math.cos(angle) * rx * waver * grow,
      cy + Math.sin(angle) * ry * waver * grow,
    ]);
  }
  return [smooth(knots)];
}

/**
 * A double underline beneath each line's run of the chosen words: a full stroke, then a shorter one just
 * below, both in the reading direction. `scale` is how many times the usual pen it is drawn with: a larger
 * one, for larger words, sits nearer to them and spaces its strokes wider.
 */
export function underlines(
  runs: readonly Box[],
  forward: 1 | -1,
  seed: number,
  scale = 1,
): Strokes {
  const random = seeded(seed);
  const strokes: Strokes = [];
  for (const run of runs) {
    const base = run.y + run.height + 2 - (scale > 1 ? run.height * 0.1 : 0);
    const stroke = (inset: [number, number], drop: number) => {
      const from = run.x + inset[0] * run.width;
      const to = run.x + run.width * (1 - inset[1]);
      const ends: [number, number] = forward > 0 ? [from - 3, to + 4] : [to + 3, from - 4];
      const knots: Point[] = [];
      for (let i = 0; i <= 4; i += 1) {
        const t = i / 4;
        // A slight sag in the middle, and a lift at the end, as a quick stroke has.
        const sag = (Math.sin(t * Math.PI) * 1.2 - t * 1.4) * scale;
        knots.push([lerp(ends[0], ends[1], t), base + drop + sag + (random() - 0.5) * 1.4]);
      }
      return smooth(knots);
    };
    strokes.push(stroke([0, 0], 0), stroke([0.06, 0.12], 5 * scale));
  }
  return strokes;
}

/**
 * A brace in the margin joining the run from `top` to `bottom`, opening towards the content: drawn down
 * in one stroke, its point at the middle facing out.
 */
export function brace(
  x: number,
  top: number,
  bottom: number,
  outward: 1 | -1,
  seed: number,
): Strokes {
  const random = seeded(seed);
  const width = 9 * outward;
  const height = bottom - top;
  const at = (u: number, v: number): Point => [
    x + u * width + (random() - 0.5) * 0.8,
    top + v * height,
  ];
  return [
    smooth([
      at(0, 0),
      at(0.55, 0.06),
      at(0.5, 0.26),
      at(0.55, 0.43),
      at(1, 0.5),
      at(0.55, 0.57),
      at(0.5, 0.76),
      at(0.55, 0.94),
      at(0, 1),
    ]),
  ];
}
