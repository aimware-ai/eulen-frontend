import { EYES, GROUND } from "../../../../src/components/eulen-character/geometry";
import type { EyePlace } from "./eye";
import { FACE, FIGURE_EYE } from "./Owl";

/**
 * The hero's one long move, as numbers for a place in its scroll (0 to 1). It opens on two letters of a
 * headline on a wall of blue. The other letters let go; the two that are left come to the middle, grow and
 * look out; then the view draws back, and the blue turns out to have been Eulen all along, standing on the
 * next part of the page.
 *
 * Everything is in the stage's pixels but the eyes, which are given in the figure's own units so they ride
 * on it.
 */

/** The parts of the move, as shares of the scroll. They overlap so nothing starts or stops alone. */
export const GATHER = [0.03, 0.42] as const;
export const DRAW_BACK = [0.4, 0.9] as const;
/** Over this stretch the eyes go from the letters' size to the figure's. */
const BECOME = [0.08, 0.6] as const;

export interface Place {
  x: number;
  y: number;
}

/** The eyes, alone on the blue, are at most this share of the stage's width apart (from their middle). */
const EYES_WIDEST = 0.26;

export interface PullBack {
  /** The stage's width. */
  width: number;
  /** The two letters, in the stage's pixels. */
  letters: readonly [EyePlace, EyePlace];
  /** Where the eyes meet the visitor, mid-way. */
  meet: Place;
  /** Where the figure stands at the end, and how large. */
  stand: Place & { scale: number };
  /** The scale at which the silhouette covers the whole stage. */
  cover: number;
}

export interface Drawn {
  /** The figure's origin in the stage, and its scale. */
  x: number;
  y: number;
  scale: number;
  /** The eyes, in the figure's units. */
  eyes: readonly [EyePlace, EyePlace];
  /** How much the eyes are the figure's (1) rather than the letters' (0). */
  figure: number;
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** How far `value` is between two marks, 0 to 1. */
export function between([from, to]: readonly [number, number], value: number): number {
  return clamp01((value - from) / (to - from));
}

export function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

/** Between two sizes by their ratio, so a zoom looks even all the way. */
function zoom(from: number, to: number, t: number): number {
  return Math.exp(lerp(Math.log(from), Math.log(to), t));
}

export function pullBackAt(progress: number, move: PullBack): Drawn {
  const { letters, meet, stand, cover } = move;
  const gathered = easeInOut(between(GATHER, progress));
  const drawn = easeInOut(between(DRAW_BACK, progress));
  const figure = easeInOut(between(BECOME, progress));

  const scale = zoom(cover, stand.scale, drawn);
  const start = { x: (letters[0].cx + letters[1].cx) / 2, y: (letters[0].cy + letters[1].cy) / 2 };
  const end = {
    x: stand.x + (FACE.x - GROUND.x) * stand.scale,
    y: stand.y + (FACE.y - GROUND.y) * stand.scale,
  };
  const middle = {
    x: lerp(lerp(start.x, meet.x, gathered), end.x, drawn),
    y: lerp(lerp(start.y, meet.y, gathered), end.y, drawn),
  };

  // On a narrow stage the silhouette that covers it has eyes wider apart than the stage is: they are held
  // to what fits, and meet the silhouette's own as it draws back past that size.
  const fits = (move.width * EYES_WIDEST) / (EYES[1].cx - FACE.x);
  const seen = (scale ** -6 + fits ** -6) ** (-1 / 6);
  const half = (letters[1].cx - letters[0].cx) / 2;
  const apart = zoom(half, (EYES[1].cx - FACE.x) * seen, figure) / scale;
  const eye = (letter: EyePlace, side: -1 | 1): EyePlace => ({
    cx: FACE.x + side * apart,
    cy: FACE.y,
    hw: zoom(letter.hw, FIGURE_EYE.hw * seen, figure) / scale,
    hh: zoom(letter.hh, FIGURE_EYE.hh * seen, figure) / scale,
  });
  return {
    x: middle.x - FACE.x * scale,
    y: middle.y - FACE.y * scale,
    scale,
    eyes: [eye(letters[0], -1), eye(letters[1], 1)],
    figure,
  };
}

/** A small, stable number from 0 to 1 for the n-th letter, so each falls its own way, the same every time. */
export function scatter(n: number, salt: number): number {
  let x = Math.imul(n + 1, 374_761_393) ^ Math.imul(salt + 1, 668_265_263);
  x = Math.imul(x ^ (x >>> 13), 1_274_126_177);
  return ((x ^ (x >>> 16)) >>> 0) / 4_294_967_295;
}

export interface Fall {
  x: number;
  y: number;
  turn: number;
}

/** Where the n-th letter is at a place in the scroll, as shares of the stage: it lets go, then drops. */
export function fallAt(progress: number, n: number): Fall {
  const start = 0.015 + 0.13 * scatter(n, 1);
  const t = clamp01((progress - start) / 0.25);
  return {
    x: (scatter(n, 2) - 0.5) * 0.14 * t,
    y: 1.25 * t * t,
    turn: (scatter(n, 3) - 0.5) * 150 * t,
  };
}
