import { type Point, resample, seeded, spline } from "../ink/ink";
import { type Box, brace, ring, type Strokes, underlines } from "./strokes";

/*
 * The site pages' pen marks (docs/design/48-site-about.md §3, 49-site-institutions.md §3): the same hand
 * as the student's marks of strokes.ts, in the pages' margins. A ring, a
 * double underline and a brace are that file's; a star, a feather, a handwritten step number, an
 * arrow and a strike through a word are drawn here (the strike for Product, 52-site-product.md §3).
 * Every mark is a few strokes in the page's pixels, built from measured boxes; their irregularity is
 * seeded, so every visit draws the same marks.
 */

/** What a mark is, as the element it is drawn on names it (`data-mark`). */
export type MarkKind =
  "ring" | "underline" | "star" | "brace" | "feather" | "numeral" | "arrow" | "strike";

export const MARK_KINDS: readonly MarkKind[] = [
  "ring",
  "underline",
  "star",
  "brace",
  "feather",
  "numeral",
  "arrow",
  "strike",
];

/** The digits a step can be numbered with, in the page's own: Latin, or Arabic-Indic in Arabic. */
export type NumeralScript = "latin" | "arabic";

const STEP = 2;

const smooth = (knots: readonly Point[]) => resample(spline(knots), STEP);

/**
 * A star of three quick strokes across one another, as a pen marks a point worth keeping: each stroke
 * through the box's middle at its own angle, a little off true and a little short or long.
 */
export function star(box: Box, seed: number): Strokes {
  const random = seeded(seed);
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const radius = Math.min(box.width, box.height) / 2;
  const turn = (random() - 0.5) * 0.3;
  return [0, 1, 2].map((index) => {
    const angle = Math.PI / 2 + turn + (index * Math.PI) / 3 + (random() - 0.5) * 0.16;
    const reach = radius * (0.88 + random() * 0.18);
    const bend = (random() - 0.5) * radius * 0.16;
    const dx = Math.cos(angle) * reach;
    const dy = Math.sin(angle) * reach;
    // Drawn from one tip through the middle, with a faint bow, as a quick stroke has.
    return smooth([
      [cx - dx, cy - dy],
      [cx - dy * (bend / reach), cy + dx * (bend / reach)],
      [cx + dx, cy + dy],
    ]);
  });
}

/**
 * A feather `height` tall, its quill's foot at (`x`, `y`), leaning towards the reading direction: the
 * vane drawn in one stroke up one side and down the other, then the shaft through it, then two nicks in
 * the vane's edge, as a doodle of a feather has.
 */
export function feather(
  x: number,
  y: number,
  height: number,
  forward: 1 | -1,
  seed: number,
): Strokes {
  const random = seeded(seed);
  const lean = 0.34 * forward;
  // The feather's own frame: v runs up its shaft (0 at the quill's foot, 1 at its tip), u across it.
  const at = (u: number, v: number): Point => {
    const jitter = (random() - 0.5) * height * 0.015;
    return [x + (u * forward + v * lean) * height * 0.5 + jitter, y - v * height + jitter];
  };
  const vane = smooth([
    at(0, 0.24),
    at(0.36, 0.34),
    at(0.5, 0.56),
    at(0.36, 0.82),
    at(0, 1),
    at(-0.28, 0.8),
    at(-0.4, 0.55),
    at(-0.28, 0.33),
    at(0, 0.24),
  ]);
  const shaft = smooth([at(0, 0), at(0.02, 0.4), at(0.01, 0.74), at(0, 0.97)]);
  const nicks = [
    smooth([at(0.44, 0.5), at(0.24, 0.47), at(0.06, 0.44)]),
    smooth([at(-0.37, 0.66), at(-0.2, 0.62), at(-0.04, 0.6)]),
  ];
  return [vane, shaft, ...nicks];
}

/**
 * A word struck out, as a hand crosses off what doesn't apply: one quick stroke through the middle of
 * its line, a little past both ends, rising slightly the way it is read.
 */
export function strike(box: Box, forward: 1 | -1, seed: number): Strokes {
  const random = seeded(seed);
  const mid = box.y + box.height * 0.54;
  const rise = Math.min(4, box.height * 0.14);
  const start = forward > 0 ? box.x - 3 : box.x + box.width + 3;
  const end = forward > 0 ? box.x + box.width + 4 : box.x - 4;
  const knots: Point[] = [];
  for (let i = 0; i <= 4; i += 1) {
    const t = i / 4;
    const sag = Math.sin(t * Math.PI) * 0.9;
    knots.push([
      start + (end - start) * t,
      mid + rise / 2 - rise * t + sag + (random() - 0.5) * 1.2,
    ]);
  }
  return [smooth(knots)];
}

/**
 * Each digit's strokes in a unit box (x right, y down), as a hand writes them: 1 to 8, and ١ to ٨.
 */
const DIGITS: Record<NumeralScript, readonly (readonly (readonly [number, number])[])[][]> = {
  latin: [
    [
      [
        [0.18, 0.22],
        [0.46, 0.02],
        [0.47, 0.5],
        [0.46, 1],
      ],
    ],
    [
      [
        [0.06, 0.24],
        [0.32, 0.02],
        [0.64, 0.1],
        [0.62, 0.38],
        [0.3, 0.72],
        [0.04, 0.99],
        [0.7, 0.97],
      ],
    ],
    [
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
    [
      [
        [0.5, 0.02],
        [0.26, 0.38],
        [0.02, 0.7],
        [0.4, 0.69],
        [0.74, 0.68],
      ],
      [
        [0.54, 0.3],
        [0.53, 0.66],
        [0.52, 1],
      ],
    ],
    // 5: down the stem into the belly, then the flag across the top.
    [
      [
        [0.16, 0.04],
        [0.12, 0.44],
        [0.4, 0.36],
        [0.62, 0.56],
        [0.58, 0.84],
        [0.32, 1],
        [0.04, 0.9],
      ],
      [
        [0.16, 0.04],
        [0.42, 0.03],
        [0.66, 0.02],
      ],
    ],
    // 6: from the top down round into its loop.
    [
      [
        [0.58, 0.04],
        [0.28, 0.28],
        [0.08, 0.66],
        [0.2, 0.96],
        [0.48, 0.97],
        [0.62, 0.74],
        [0.46, 0.54],
        [0.14, 0.62],
      ],
    ],
    // 7: the bar, then down to its foot.
    [
      [
        [0.04, 0.06],
        [0.36, 0.05],
        [0.68, 0.04],
        [0.44, 0.46],
        [0.28, 1],
      ],
    ],
    // 8: one stroke, the top bowl then the bottom, back up to close.
    [
      [
        [0.56, 0.1],
        [0.3, 0.02],
        [0.14, 0.22],
        [0.36, 0.44],
        [0.6, 0.64],
        [0.5, 0.96],
        [0.18, 0.94],
        [0.12, 0.7],
        [0.36, 0.46],
        [0.6, 0.26],
        [0.56, 0.1],
      ],
    ],
  ],
  arabic: [
    [
      [
        [0.34, 0.02],
        [0.36, 0.5],
        [0.4, 1],
      ],
    ],
    [
      [
        [0.66, 0.02],
        [0.58, 0.26],
        [0.4, 0.08],
        [0.3, 0.32],
        [0.3, 0.66],
        [0.34, 1],
      ],
    ],
    [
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
    [
      [
        [0.66, 0.04],
        [0.36, 0.08],
        [0.26, 0.28],
        [0.56, 0.44],
        [0.3, 0.56],
        [0.24, 0.8],
        [0.44, 0.98],
        [0.7, 0.92],
      ],
    ],
    // ٥: a small round loop, sitting low.
    [
      [
        [0.38, 0.3],
        [0.16, 0.6],
        [0.26, 0.94],
        [0.52, 0.94],
        [0.62, 0.62],
        [0.38, 0.3],
      ],
    ],
    // ٦: the hook at the top, then down.
    [
      [
        [0.12, 0.06],
        [0.32, 0.16],
        [0.56, 0.08],
        [0.5, 0.52],
        [0.46, 1],
      ],
    ],
    // ٧: down and back up, open at the top.
    [
      [
        [0.08, 0.04],
        [0.24, 0.5],
        [0.38, 0.98],
        [0.52, 0.5],
        [0.7, 0.04],
      ],
    ],
    // ٨: up and back down, open at the foot.
    [
      [
        [0.08, 0.98],
        [0.24, 0.5],
        [0.38, 0.02],
        [0.52, 0.5],
        [0.7, 0.98],
      ],
    ],
  ],
};

/**
 * A handwritten digit filling the height of its box, slanting a little as a quick hand does: `digit`
 * from 1 to 8, in the page's script.
 */
export function numeral(box: Box, digit: number, script: NumeralScript, seed: number): Strokes {
  const strokes = DIGITS[script][digit - 1];
  if (strokes === undefined) return [];
  const random = seeded(seed);
  const height = box.height;
  const left = box.x + (box.width - height * 0.74) / 2;
  const slant = 0.08;
  return strokes.map((stroke) =>
    smooth(
      stroke.map(([u, v]): Point => [
        left + (u + (1 - v) * slant) * height + (random() - 0.5) * height * 0.04,
        box.y + v * height + (random() - 0.5) * height * 0.04,
      ]),
    ),
  );
}

/**
 * A short arrow drawn up from below the start of a box, pointing at it: the shaft in one curving stroke
 * that ends just short of the box, then the head's two flicks. It comes in from the side the line is
 * read from.
 */
export function arrow(box: Box, forward: 1 | -1, seed: number): Strokes {
  const random = seeded(seed);
  const edge = forward > 0 ? box.x : box.x + box.width;
  const tip: Point = [edge - 10 * forward, box.y + box.height * 0.55];
  const reach = Math.min(76, Math.max(48, box.height * 1.6));
  const from: Point = [tip[0] - reach * forward, tip[1] + reach * 0.62];
  const wobble = () => (random() - 0.5) * 3;
  const shaft = smooth([
    from,
    [from[0] + reach * 0.18 * forward + wobble(), from[1] - reach * 0.36 + wobble()],
    [tip[0] - reach * 0.42 * forward + wobble(), tip[1] - reach * 0.04 + wobble()],
    tip,
  ]);
  // The head's flicks: back from the tip, on either side of the shaft's last direction.
  const before = shaft[Math.max(0, shaft.length - 6)]!;
  const angle = Math.atan2(tip[1] - before[1], tip[0] - before[0]);
  const flick = (side: number): Point[] => {
    const turn = angle + Math.PI + side * 0.55;
    const length = 11 + random() * 2;
    return smooth([[tip[0] + Math.cos(turn) * length, tip[1] + Math.sin(turn) * length], tip]);
  };
  return [shaft, flick(1), flick(-1)];
}

/** What a mark is drawn from: the boxes of the element it marks, and the page's reading direction. */
export interface MarkTarget {
  kind: MarkKind;
  /** The element's box, in the page's pixels. */
  box: Box;
  /** Its lines' boxes, for an underline under words that run across more than one line. */
  lines: readonly Box[];
  forward: 1 | -1;
  seed: number;
  /** A numeral's digit and script. */
  digit?: number;
  script?: NumeralScript;
  /** How many times the usual pen it is drawn with. */
  scale?: number;
}

/** A mark's strokes, in drawing order, for the element it is drawn on. */
export function markStrokes({
  kind,
  box,
  lines,
  forward,
  seed,
  digit = 1,
  script = "latin",
  scale = 1,
}: MarkTarget): Strokes {
  if (kind === "ring") {
    // The plain ring reaches well past a word's ends; on a large heading that runs into the word before.
    // Drawn here, it reaches a little past them only, whatever the size of the words it rings.
    const inset = Math.max(10, box.height * 0.35) - Math.max(8, box.height * 0.12);
    return ring({ ...box, x: box.x + inset, width: Math.max(1, box.width - inset * 2) }, seed);
  }
  if (kind === "underline")
    return underlines(lines.length > 0 ? lines : [box], forward, seed, scale);
  if (kind === "star") return star(box, seed);
  if (kind === "numeral") return numeral(box, digit, script, seed);
  if (kind === "arrow") return arrow(box, forward, seed);
  if (kind === "strike") {
    return (lines.length > 0 ? lines : [box]).flatMap((line, at) =>
      strike(line, forward, seed + at),
    );
  }
  if (kind === "brace") {
    // In the margin before the list it joins, its point facing away from the list.
    const gap = 10;
    const x = forward > 0 ? box.x - gap : box.x + box.width + gap;
    return brace(x, box.y + 4, box.y + box.height - 4, forward > 0 ? -1 : 1, seed);
  }
  // The feather: past the word's end and the stop after it, standing on its baseline (the word ends
  // its line).
  const height = Math.max(22, box.height * 1.35);
  const x = forward > 0 ? box.x + box.width + height * 0.4 : box.x - height * 0.4;
  return feather(x, box.y + box.height * 0.82, height, forward, seed);
}
