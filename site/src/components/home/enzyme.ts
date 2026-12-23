import { type Point, ink, resample, spline } from "../ink/ink";

/**
 * The enzyme drawn over "From an answer to cards" (docs/design/41-site-bridge-and-page.md §3): the molecule the two
 * windows' question is about, as a doodle in the margin. Traced from the founders' reference drawing,
 * in its coordinates: the enzyme's rounded body with the notch where it holds what it works on, four
 * folds inside it, and the freed product flying off with two strokes of motion. Inked once, when the
 * module loads, so the pre-rendered page already carries it.
 */

/** The reference's frame around the drawing, as the SVG's view box. */
export const ENZYME_VIEW_BOX = "335 230 800 540";

/** The body, clockwise from the top of its upper lobe; the notch opens to the right. */
const BODY: readonly Point[] = [
  [555, 245],
  [598, 266],
  [628, 298],
  [668, 297],
  [722, 271],
  [762, 270],
  [802, 291],
  [829, 332],
  [827, 384],
  [798, 410],
  [745, 421],
  [706, 446],
  [688, 491],
  [701, 539],
  [741, 569],
  [792, 575],
  [852, 560],
  [881, 598],
  [902, 641],
  [894, 681],
  [860, 700],
  [811, 700],
  [785, 716],
  [769, 741],
  [735, 752],
  [699, 739],
  [660, 718],
  [619, 713],
  [576, 731],
  [545, 724],
  [530, 690],
  [525, 641],
  [499, 619],
  [455, 631],
  [414, 664],
  [370, 659],
  [349, 620],
  [366, 580],
  [401, 551],
  [408, 520],
  [386, 490],
  [365, 455],
  [371, 420],
  [405, 401],
  [446, 386],
  [461, 350],
  [458, 310],
  [481, 270],
  [520, 249],
];

/** The product it has just let go of. */
const PRODUCT: readonly Point[] = [
  [921, 499],
  [931, 474],
  [961, 462],
  [996, 462],
  [1031, 425],
  [1080, 410],
  [1102, 426],
  [1105, 465],
  [1119, 495],
  [1094, 516],
  [1060, 531],
  [1045, 561],
  [1025, 595],
  [1001, 600],
  [990, 579],
  [990, 536],
  [975, 516],
  [935, 515],
];

/** The folds inside the body, and the two strokes of motion; each one stroke of the pen. */
const STROKES: readonly (readonly Point[])[] = [
  [
    [566, 332],
    [540, 345],
    [528, 376],
    [530, 410],
    [514, 436],
    [485, 458],
  ],
  [
    [671, 394],
    [686, 372],
    [716, 365],
  ],
  [
    [497, 519],
    [521, 500],
    [561, 497],
    [590, 516],
    [601, 560],
    [621, 590],
    [663, 596],
  ],
  [
    [731, 669],
    [755, 657],
    [786, 652],
  ],
  [
    [879, 398],
    [917, 333],
  ],
  [
    [912, 405],
    [963, 370],
  ],
];

const PEN = 17;
const STEP = 6;

/** A shape drawn round in one stroke: the pen ends a little past where it began. */
function loop(points: readonly Point[]): Point[] {
  const round = resample(spline(points, true), STEP);
  return [...round, ...round.slice(1, 5)];
}

export const ENZYME_PATHS: readonly string[] = [
  ink(loop(BODY), { size: PEN, taper: [10, 26], seed: 21 }),
  ink(loop(PRODUCT), { size: PEN * 0.95, taper: [8, 20], seed: 22 }),
  ...STROKES.map((points, index) =>
    ink(resample(spline(points), STEP), { size: PEN * 0.9, taper: [12, 18], seed: 30 + index }),
  ),
];
