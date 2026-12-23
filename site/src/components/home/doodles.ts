import { type Point, lerp, resample, seeded, spline } from "../ink/ink";

/**
 * The closing's two hand-drawn lines (docs/design/41-site-bridge-and-page.md §3): each starts beside
 * Eulen, curves out past the words and comes back to one of the two actions. One ends in an arrow at
 * Start free, the other in a star beside Sign in. They are drawn from the page's measured layout, in
 * the section's own pixels, so they stay beside the words at every width, in either direction. Their
 * irregularity is a seeded stream, so the same drawing appears on every visit.
 */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DoodleLayout {
  /** Eulen's box. */
  eulen: Box;
  /** The heading and lead together: what the lines go around. */
  text: Box;
  /** Start free, which the arrow points to. */
  primary: Box;
  /** Sign in, which the star sits beside. */
  secondary: Box;
  /** How far left and right a line may go: the viewport's edges, a little inside. */
  left: number;
  right: number;
  /** The side Start free is on: -1 left (left to right), 1 right (right to left). */
  primarySide: -1 | 1;
}

export interface DoodleLines {
  /** The line to Start free, and its arrowhead: one stroke from wing to tip to wing. */
  arrow: { line: Point[]; head: Point[] };
  /** The line to Sign in, and its star: one stroke, closed with a slight overshoot. */
  star: { line: Point[]; star: Point[] };
}

/** How each line leaves Eulen: a different gap and height for each, so they never mirror. */
const START = {
  arrow: { gap: 14, at: 0.38, rise: 20, seed: 41 },
  star: { gap: 32, at: 0.66, rise: 8, seed: 73 },
} as const;

const STAR_RADIUS = 13;
/** From Sign in's edge to the star's nearest point. */
const STAR_GAP = 16;
const ARROW_GAP = 12;
/** How far the arrowhead's wings reach back from its tip. */
const HEAD = 13;
/** The narrowest margin beside the words a line can run down. */
const MIN_ROOM = 10;
const STEP = 3;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const smoothstep = (edge: number, value: number) => {
  const t = clamp(value / edge, 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * The hand's waver: a slow wave across the line, at most `amplitude` from it and none at its two ends,
 * so the line still starts beside Eulen and still arrives where it points.
 */
function waver(points: readonly Point[], amplitude: number, random: () => number): Point[] {
  const wave = 110 + random() * 50;
  const phase = random() * Math.PI * 2;
  const ripple = random() * Math.PI * 2;
  const total = (points.length - 1) * STEP;
  return points.map((point, index) => {
    if (index === 0 || index === points.length - 1) return point;
    const before = points[index - 1]!;
    const after = points[index + 1]!;
    const dx = after[0] - before[0];
    const dy = after[1] - before[1];
    const length = Math.hypot(dx, dy) || 1;
    const along = index * STEP;
    // Fullest where the line runs down beside the words; quieter where it runs across, under them.
    const envelope =
      smoothstep(70, along) * smoothstep(60, total - along) * (0.35 + 0.65 * Math.abs(dy / length));
    const offset =
      amplitude *
      envelope *
      (0.92 * Math.sin((along / wave) * Math.PI * 2 + phase) +
        0.08 * Math.sin((along / (wave * 0.45)) * Math.PI * 2 + ripple));
    return [point[0] - (dy / length) * offset, point[1] + (dx / length) * offset];
  });
}

/**
 * A line drawn by hand through the points: curved, then wavering, evenly spaced. However narrow the
 * margin, it stays `clearance` outside the words while it runs beside them, and on the screen. Under
 * the words, where it runs across to an action, it is left alone: its turn is already clear below them,
 * and holding it there would fold the stroke back on itself.
 */
function handLine(
  points: readonly Point[],
  amplitude: number,
  random: () => number,
  { text, left, right }: DoodleLayout,
  side: -1 | 1,
  clearance: number,
): Point[] {
  const top = text.y - clearance;
  const bottom = text.y + text.height;
  const edge = side < 0 ? text.x - clearance : text.x + text.width + clearance;
  return waver(resample(spline(points), STEP), amplitude, random).map(([x, y]): Point => {
    const beside = y > top && y < bottom ? (side < 0 ? Math.min(x, edge) : Math.max(x, edge)) : x;
    return [clamp(beside, left, right), y];
  });
}

/** Straight strokes between corners, a little uneven, as a pen draws them. */
function strokes(corners: readonly Point[], random: () => number): Point[] {
  const out: Point[] = [corners[0]!];
  for (let i = 1; i < corners.length; i += 1) {
    const [ax, ay] = corners[i - 1]!;
    const [bx, by] = corners[i]!;
    const length = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(2, Math.round(length / 2.5));
    const bow = (random() - 0.5) * Math.min(2.4, length * 0.08);
    for (let s = 1; s <= steps; s += 1) {
      const t = s / steps;
      const lift = Math.sin(t * Math.PI) * bow;
      out.push([
        lerp(ax, bx, t) - ((by - ay) / length) * lift,
        lerp(ay, by, t) + ((bx - ax) / length) * lift,
      ]);
    }
  }
  return out;
}

/** Where a line leaves Eulen, and the column beside the words it runs down. */
function route(layout: DoodleLayout, side: -1 | 1, start: (typeof START)[keyof typeof START]) {
  const { eulen, text, left, right } = layout;
  const from: Point = [
    side < 0 ? eulen.x - start.gap : eulen.x + eulen.width + start.gap,
    eulen.y + eulen.height * start.at,
  ];
  const edge = side < 0 ? text.x : text.x + text.width;
  const room = Math.max(0, side < 0 ? edge - left : right - edge);
  const offset = Math.min(56, room * 0.45);
  const column = edge + side * offset;
  // The waver keeps well clear of the words, and of the viewport's edge when the margin is narrow.
  const amplitude = clamp(offset * 0.25, 1, 8);
  const bulge = Math.min(12, room * 0.12);
  // Where the line turns in under the words' near corner, on its way to an action.
  const turn: Point = [column, text.y + text.height + 14];
  const clearance = Math.min(8, offset * 0.7);
  return { from, column, amplitude, bulge, turn, clearance };
}

/** The line to Start free, ending in an arrowhead that points straight at it. */
function arrowLine(layout: DoodleLayout): DoodleLines["arrow"] {
  const side = layout.primarySide;
  const random = seeded(START.arrow.seed);
  const { from, column, amplitude, bulge, turn, clearance } = route(layout, side, START.arrow);
  const { text, primary } = layout;
  const tip: Point = [
    side < 0 ? primary.x - ARROW_GAP : primary.x + primary.width + ARROW_GAP,
    primary.y + primary.height * 0.5,
  ];
  const jitter = () => (random() - 0.5) * 10;
  const line = handLine(
    [
      from,
      [lerp(from[0], column, 0.5), from[1] - START.arrow.rise + jitter()],
      [column + side * bulge * 0.5, text.y - 12 + jitter() * 0.4],
      [column + side * bulge, text.y + text.height * 0.35 + jitter()],
      [column, text.y + text.height * 0.8 + jitter() * 0.5],
      turn,
      [lerp(turn[0], tip[0], 0.5), tip[1] + 12 + jitter() * 0.4],
      [tip[0] + side * 26, tip[1] + 2],
      tip,
    ],
    amplitude,
    random,
    layout,
    side,
    clearance,
  );
  // The arrowhead follows the line's last stretch, so it points where the line arrives.
  const back = line[Math.max(0, line.length - 5)]!;
  const angle = Math.atan2(tip[1] - back[1], tip[0] - back[0]);
  const wing = (spread: number, length: number): Point => [
    tip[0] - Math.cos(angle + spread) * length,
    tip[1] - Math.sin(angle + spread) * length,
  ];
  const head = strokes(
    [wing(0.5 + random() * 0.08, HEAD), tip, wing(-0.46 - random() * 0.08, HEAD - 1.5)],
    random,
  );
  return { line, head };
}

/** The line to Sign in, ending just short of a star drawn beside it. */
function starLine(layout: DoodleLayout): DoodleLines["star"] {
  const side = layout.primarySide < 0 ? 1 : -1;
  const random = seeded(START.star.seed);
  const { from, column, amplitude, bulge, turn, clearance } = route(layout, side, START.star);
  const { text, secondary } = layout;
  const r = STAR_RADIUS;
  const center: Point = [starX(layout), secondary.y + secondary.height * 0.3];
  const end: Point = [center[0] + side * r * 0.95, center[1] - r * 1.25];
  const jitter = () => (random() - 0.5) * 10;
  const line = handLine(
    [
      from,
      [lerp(from[0], column, 0.55), from[1] - START.star.rise + jitter()],
      [column + side * bulge * 0.5, text.y - 10 + jitter() * 0.4],
      [column + side * bulge, text.y + text.height * 0.3 + jitter()],
      [column + side * bulge * 0.3, text.y + text.height * 0.78 + jitter() * 0.5],
      turn,
      [end[0] + side * 12, end[1] - 18],
      end,
    ],
    amplitude,
    random,
    layout,
    side,
    clearance,
  );
  // A five-pointed star in one stroke, its points a little uneven, closing just past where it began.
  const tilt = (random() - 0.5) * 0.35;
  const corners: Point[] = Array.from({ length: 6 }, (_, k) => {
    const angle = -Math.PI / 2 + tilt + ((k % 5) * 4 * Math.PI) / 5;
    const reach = r * (0.9 + random() * 0.2);
    return [center[0] + Math.cos(angle) * reach, center[1] + Math.sin(angle) * reach];
  });
  const [first, second] = [corners[0]!, corners[1]!];
  corners.push([lerp(first[0], second[0], 0.22), lerp(first[1], second[1], 0.22)]);
  return { line, star: strokes(corners, random) };
}

/** Where the star's middle falls: beside Sign in, on its far side from Start free. */
function starX({ secondary, primarySide }: DoodleLayout): number {
  return primarySide > 0
    ? secondary.x - STAR_RADIUS - STAR_GAP
    : secondary.x + secondary.width + STAR_RADIUS + STAR_GAP;
}

/**
 * Whether the lines have room: a margin beside the words on each side to run down, and space beside
 * each action for the arrowhead and the star. When the words or the actions fill the width (a very
 * narrow screen, or very large text), there is none, and the closing is better without them than with
 * a star over a button.
 */
function fits(layout: DoodleLayout): boolean {
  const { text, primary, left, right, primarySide } = layout;
  const head =
    primarySide < 0 ? primary.x - ARROW_GAP - HEAD : primary.x + primary.width + ARROW_GAP + HEAD;
  const star = starX(layout);
  return (
    text.x - left >= MIN_ROOM &&
    right - (text.x + text.width) >= MIN_ROOM &&
    head >= left &&
    head <= right &&
    star - STAR_RADIUS - 2 >= left &&
    star + STAR_RADIUS + 2 <= right
  );
}

/** The two lines for this layout, or none when it leaves them no room. */
export function doodleLines(layout: DoodleLayout): DoodleLines | null {
  if (!fits(layout)) return null;
  return { arrow: arrowLine(layout), star: starLine(layout) };
}
