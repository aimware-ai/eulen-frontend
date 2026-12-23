import { type Point, lerp, resample, seeded, spline } from "../ink/ink";
import type { Box } from "./path";

/*
 * The notes in the margins of Moments' windows (docs/design/42-site-scroll-path.md §5): what a student
 * marks with a pen while the path draws past. A wavy ring round "Got it", a double underline beneath the
 * passage's key words, "3." beside the third note on the draft, and a brace joining two results from
 * one course. Each is a few hand strokes, built here in the scope's pixels from measured boxes; their
 * irregularity is seeded, so every visit draws the same marks.
 */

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
 * below, both in the reading direction.
 */
export function underlines(runs: readonly Box[], forward: 1 | -1, seed: number): Strokes {
  const random = seeded(seed);
  const strokes: Strokes = [];
  for (const run of runs) {
    const base = run.y + run.height + 2;
    const stroke = (inset: [number, number], drop: number) => {
      const from = run.x + inset[0] * run.width;
      const to = run.x + run.width * (1 - inset[1]);
      const ends: [number, number] = forward > 0 ? [from - 3, to + 4] : [to + 3, from - 4];
      const knots: Point[] = [];
      for (let i = 0; i <= 4; i += 1) {
        const t = i / 4;
        // A slight sag in the middle, and a lift at the end, as a quick stroke has.
        const sag = Math.sin(t * Math.PI) * 1.2 - t * 1.4;
        knots.push([lerp(ends[0], ends[1], t), base + drop + sag + (random() - 0.5) * 1.4]);
      }
      return smooth(knots);
    };
    strokes.push(stroke([0, 0], 0), stroke([0.06, 0.12], 5));
  }
  return strokes;
}

/** The numeral's strokes in a unit box (x right, y down), and the period after it. */
const NUMERALS = {
  /** "3": two bowls, written top to bottom. */
  latin: {
    width: 0.62,
    strokes: [
      [
        [0.04, 0.16],
        [0.28, 0],
        [0.56, 0.12],
        [0.5, 0.34],
        [0.22, 0.47],
        [0.54, 0.6],
        [0.6, 0.82],
        [0.34, 1],
        [0.02, 0.88],
      ],
    ],
  },
  /** "٣": three teeth along the top, written from the right, then the stem down from the left. */
  arabic: {
    width: 0.74,
    strokes: [
      [
        [0.74, 0],
        [0.64, 0.3],
        [0.53, 0.02],
        [0.41, 0.32],
        [0.27, 0],
        [0.18, 0.34],
        [0.1, 0.66],
        [0.02, 1],
      ],
    ],
  },
} as const;

export type NumeralScript = keyof typeof NUMERALS;

/** The width of a numeral and its period at a given height: what `numeral` needs beside its line. */
export function numeralWidth(height: number, script: NumeralScript): number {
  return height * (NUMERALS[script].width + 0.34);
}

/**
 * A handwritten numeral and its period, `height` tall, its edge nearest the line it numbers at `edge`:
 * "3." before a line read left to right, or "٣." (its period on the left) before one read right to left.
 */
export function numeral(
  edge: number,
  top: number,
  height: number,
  script: NumeralScript,
  forward: 1 | -1,
  seed: number,
): Strokes {
  const random = seeded(seed);
  const { width, strokes } = NUMERALS[script];
  const total = numeralWidth(height, script);
  // The numeral's own box, then the period beyond it in the reading direction, next to the line.
  const left = forward > 0 ? edge - total : edge + total - height * width;
  const slant = 0.08;
  const place = ([u, v]: readonly [number, number]): Point => [
    left + (u + (1 - v) * slant) * height + (random() - 0.5) * height * 0.04,
    top + v * height + (random() - 0.5) * height * 0.04,
  ];
  const digits = strokes.map((stroke) => smooth(stroke.map(place)));
  const dotX = forward > 0 ? edge - height * 0.12 : edge + height * 0.12;
  const dotY = top + height * 0.92;
  // The period: a dab of the pen, a small turn round on itself.
  const dot: Point[] = Array.from({ length: 7 }, (_, i): Point => {
    const angle = (i / 6) * Math.PI * 2;
    return [dotX + Math.cos(angle) * 1.1, dotY + Math.sin(angle) * 1.1];
  });
  return [...digits, dot];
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

/** A mark, placed in the drawing: where the reading position starts drawing it, and over how much. */
export interface Note {
  strokes: Strokes;
  /** The reading position at which its first point is drawn. */
  start: number;
  /** How much further the reading position goes while it is drawn. */
  span: number;
}

/**
 * How much of each of a note's strokes is drawn when the reading position is at `reading`: none before
 * its start, every point once it has gone `span` further, and in between the strokes in order, as a pen
 * draws them.
 */
export function drawnStrokes(note: Note, reading: number): Strokes {
  const total = note.strokes.reduce((sum, stroke) => sum + stroke.length, 0);
  const share = Math.min(1, Math.max(0, (reading - note.start) / note.span));
  let left = Math.round(share * total);
  const out: Strokes = [];
  for (const stroke of note.strokes) {
    if (left <= 0) break;
    out.push(stroke.slice(0, left));
    left -= stroke.length;
  }
  return out;
}

/**
 * Where a note starts: once the reading position has reached its top, and the path has been drawn down
 * to that height, so the marks follow the line rather than run ahead of it.
 */
export function noteStart(line: readonly Point[], keys: readonly number[], top: number): number {
  const index = line.findIndex(([, y]) => y >= top);
  return Math.max(top, index < 0 ? keys[keys.length - 1]! : keys[index]!);
}
