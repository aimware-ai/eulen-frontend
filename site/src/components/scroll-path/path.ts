import { type Point, lerp, resample, seeded, spline } from "../ink/ink";

/**
 * The path down from the hero (docs/design/42-site-scroll-path.md): one thick white line, drawn by
 * hand, that leaves the hero beside its showcase, sweeps down past Moments' opening words and then
 * runs from moment to moment: down the margin beside each one's words, across the open gap to the next,
 * looping round itself here and there, until it ends in an arrow over the last moment's window. Built
 * from the measured layout in the scope's own pixels, so it fits every width and either direction; its
 * irregularity is seeded, so every visit draws the same line.
 */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Row {
  words: Box;
  window: Box;
  /** The physical side of the margin the line runs down beside this row: its words' side. */
  side: -1 | 1;
}

export interface PathLayout {
  /** Where the pen sets down, at the hero's foot. */
  start: Point;
  /** Moments' opening words. */
  head: Box;
  /** The moments, in order. */
  rows: readonly Row[];
  /** The physical side the line begins on: the reading end. */
  endSide: -1 | 1;
  /** How far left and right the line may go: the viewport's edges, a little inside. */
  left: number;
  right: number;
}

export interface ScrollPath {
  /** The line, evenly spaced, from the hero to the arrow's tip. */
  line: Point[];
  /** The arrowhead: one stroke from wing to tip to wing. */
  head: Point[];
  /**
   * For each point of the line, how far down the page the reading position must be before it is drawn.
   * Never less than the point's own height, and always rising, so the pen moves on even across the page.
   */
  keys: number[];
}

/** Spacing of the line's points, in pixels. */
export const STEP = 4;
/** How far the line keeps from words and windows. */
const CLEARANCE = 14;
/** Scroll spent per pixel of line where the line runs across rather than down. */
const ACROSS = 0.3;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const bottom = (box: Box) => box.y + box.height;
const right = (box: Box) => box.x + box.width;

interface Band {
  top: number;
  bottom: number;
}

function band(row: Row): Band {
  return {
    top: Math.min(row.words.y, row.window.y),
    bottom: Math.max(bottom(row.words), bottom(row.window)),
  };
}

/** The moments' outer edges: the margins lie beyond them. */
function contentEdges(rows: readonly Row[]): { start: number; end: number } {
  const boxes = rows.flatMap((row) => [row.words, row.window]);
  return { start: Math.min(...boxes.map((box) => box.x)), end: Math.max(...boxes.map(right)) };
}

function twoColumns(row: Row): boolean {
  return right(row.words) <= row.window.x || right(row.window) <= row.words.x;
}

export function scrollPath(layout: PathLayout): ScrollPath | null {
  const { rows, head, start, endSide, left, right: limit } = layout;
  if (rows.length < 2) return null;
  const edges = contentEdges(rows);
  const margin = (side: -1 | 1) => {
    const edge = side < 0 ? edges.start : edges.end;
    const room = Math.max(0, side < 0 ? edge - left : limit - edge);
    return { x: edge + side * Math.min(64, room * 0.5), room };
  };
  const bands = rows.map(band);
  const wide = twoColumns(rows[0]!);
  const random = seeded(19);
  const jitter = (size: number) => (random() - 0.5) * size;

  // The opening: beside the words on the open side when they leave room, else down the margin.
  const headEnd = endSide > 0 ? right(head) : head.x;
  const opening = wide
    ? lerp(headEnd, endSide > 0 ? edges.end : edges.start, 0.45)
    : margin(endSide).x;
  const way: Point[] = [
    start,
    [lerp(start[0], opening, 0.55), lerp(start[1], head.y, 0.55)],
    [opening + jitter(30), head.y + head.height * 0.55],
  ];
  let from = { x: opening, bottom: Math.max(bottom(head), way[2]![1]) };
  const crossings: { at: Point; above: number; below: number }[] = [];
  const turns: { at: Point; side: -1 | 1 }[] = [];

  rows.forEach((row, index) => {
    const { top, bottom: foot } = bands[index]!;
    const last = index === rows.length - 1;
    const gap = top - from.bottom;
    if (last) {
      // The end: across the last gap to just above the last window's middle, pointing down at it.
      const tip: Point = [row.window.x + row.window.width / 2, top - gap * 0.62];
      const towards = from.x < tip[0] ? -1 : 1;
      way.push(
        [lerp(from.x, tip[0], 0.4), from.bottom + gap * 0.2],
        [tip[0] + towards * 20, tip[1] - Math.min(24, (tip[1] - from.bottom) * 0.55)],
        tip,
      );
      return;
    }
    const { side } = row;
    const { x } = margin(side);
    const across: Point = [lerp(from.x, x, 0.5), from.bottom + gap * 0.5];
    crossings.push({ at: across, above: from.bottom, below: top });
    way.push(
      [lerp(from.x, x, 0.22), from.bottom + gap * 0.3 + jitter(gap * 0.1)],
      across,
      [lerp(from.x, x, 0.8), from.bottom + gap * 0.72 + jitter(gap * 0.1)],
      [x, top + (foot - top) * 0.1],
      [x + side * jitter(12), top + (foot - top) * 0.5],
      [x, foot - (foot - top) * 0.1],
    );
    turns.push({ at: [x, top + (foot - top) * 0.5], side });
    from = { x, bottom: foot };
  });

  // Drawn by hand: curved through the way, wavering a little, kept clear of every word and window, then
  // eased round wherever keeping clear bent it, and held clear once more by a narrower margin.
  // Its wave is as wide as the narrower margin allows: full on a wide screen, slight on a phone.
  const narrowest = Math.min(margin(-1).room, margin(1).room);
  let line = waver(resample(spline(way), STEP), clamp(narrowest * 0.12, 1.5, 7), random);
  line = keepClear(line, layout, bands, edges, wide, CLEARANCE);
  line = keepClear(smooth(line, 7, 3), layout, bands, edges, wide, CLEARANCE / 2);

  // A few loops, where there is room for them: between the first two moments, beside the second, and
  // between the third and fourth.
  const sites = [
    crossings[1] && { at: crossings[1].at, room: roomAcross(crossings[1]) },
    turns[1] && { at: turns[1].at, room: roomBeside(turns[1], edges, left, limit) },
    crossings[3] && { at: crossings[3].at, room: roomAcross(crossings[3]) },
  ].filter((site): site is { at: Point; room: Room } => Boolean(site));
  for (const site of sites) line = loop(line, site.at, site.room, random);

  return { line, head: arrowhead(line), keys: keysFor(line) };
}

/** How much room a loop has on each side of the line. */
interface Room {
  /** The axis the loop may swell along: across a run down the page it is x, along one across it, y. */
  axis: 0 | 1;
  low: number;
  high: number;
  /** The smallest loop worth drawing there: in an open gap a small one reads; in a margin it is lost. */
  least: number;
}

function roomAcross({ above, below }: { above: number; below: number }): Room {
  return { axis: 1, low: above + CLEARANCE, high: below - CLEARANCE, least: 9 };
}

function roomBeside(
  { side }: { side: -1 | 1 },
  edges: { start: number; end: number },
  left: number,
  limit: number,
): Room {
  return side < 0
    ? { axis: 0, low: left, high: edges.start - CLEARANCE, least: 14 }
    : { axis: 0, low: edges.end + CLEARANCE, high: limit, least: 14 };
}

/** A slow, uneven wave across the line, none at its two ends, so it still starts and ends exactly. */
function waver(points: readonly Point[], amplitude: number, random: () => number): Point[] {
  const wave = 220 + random() * 80;
  const phase = random() * Math.PI * 2;
  const total = (points.length - 1) * STEP;
  return points.map((point, index) => {
    if (index === 0 || index === points.length - 1) return point;
    const before = points[index - 1]!;
    const after = points[index + 1]!;
    const dx = after[0] - before[0];
    const dy = after[1] - before[1];
    const length = Math.hypot(dx, dy) || 1;
    const along = index * STEP;
    const envelope = Math.min(1, along / 120, (total - along) / 160);
    const offset =
      amplitude *
      envelope *
      (0.75 * Math.sin((along / wave) * Math.PI * 2 + phase) +
        0.25 * Math.sin((along / (wave * 0.41)) * Math.PI * 2 + phase * 1.7));
    return [point[0] - (dy / length) * offset, point[1] + (dx / length) * offset];
  });
}

/**
 * Every point beside a moment stays in the margin, outside the words and the window; every point
 * beside the opening words stays clear of them; and the whole line stays on the screen.
 */
function keepClear(
  points: readonly Point[],
  { head, endSide, left, right: limit }: PathLayout,
  bands: readonly Band[],
  edges: { start: number; end: number },
  wide: boolean,
  margin: number,
): Point[] {
  const middle = (edges.start + edges.end) / 2;
  return points.map(([x, y]): Point => {
    let clear = x;
    if (bands.some((b) => y > b.top - margin && y < b.bottom + margin)) {
      clear = x < middle ? Math.min(x, edges.start - margin) : Math.max(x, edges.end + margin);
    } else if (y > head.y - margin && y < bottom(head) + margin) {
      const near = endSide > 0 ? right(head) + margin : head.x - margin;
      if (wide) clear = endSide > 0 ? Math.max(x, near) : Math.min(x, near);
      else
        clear = endSide > 0 ? Math.max(x, edges.end + margin) : Math.min(x, edges.start - margin);
    }
    return [clamp(clear, left, limit), y];
  });
}

/**
 * The line eased: each point moved toward the average of its neighbours, `reach` points either side,
 * `passes` times. The first and last stretches stay where they are, so the line still starts and ends
 * exactly.
 */
function smooth(points: readonly Point[], reach: number, passes: number): Point[] {
  let out = [...points];
  const pinned = reach * 2;
  for (let pass = 0; pass < passes; pass += 1) {
    out = out.map((point, index) => {
      if (index < pinned || index >= out.length - pinned) return point;
      let x = 0;
      let y = 0;
      for (let k = -reach; k <= reach; k += 1) {
        x += out[index + k]![0];
        y += out[index + k]![1];
      }
      const count = reach * 2 + 1;
      return [x / count, y / count];
    });
  }
  return out;
}

/**
 * A loop of the pen at the point of the line nearest `at`, as a hand makes one: it swings out to one
 * side, doubles back across itself and goes on (a prolate cycloid, a little uneven), as large as its
 * room allows; none where the room is too small for one.
 */
function loop(points: readonly Point[], at: Point, room: Room, random: () => number): Point[] {
  let index = 0;
  let nearest = Infinity;
  points.forEach(([x, y], i) => {
    const distance = Math.hypot(x - at[0], y - at[1]);
    if (distance < nearest) {
      nearest = distance;
      index = i;
    }
  });
  if (index < 4 || index > points.length - 8) return [...points];
  const p = points[index]!;
  const q = points[index + 2]!;
  const length = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
  const d: Point = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
  const value = p[room.axis];
  const lowRoom = value - room.low;
  const highRoom = room.high - value;
  // The loop swells toward the side with more room, along the normal that points there.
  const toward = highRoom > lowRoom ? 1 : -1;
  const radius = Math.min(32, (Math.max(lowRoom, highRoom) - 4) / 2);
  if (radius < room.least) return [...points];
  let n: Point = [-d[1], d[0]];
  if (Math.sign(n[room.axis]) !== toward) n = [-n[0], -n[1]];
  // Along the line it advances 2πa in all and swings back by c; across it, it reaches 2b. With c > a it
  // doubles back, and with c half again as large as b the loop is round rather than tall.
  const a = radius * 0.42;
  const b = radius;
  const c = radius * 1.5;
  const skip = Math.max(1, Math.round((Math.PI * 2 * a) / STEP));
  const count = Math.max(16, Math.round((Math.PI * 2 * radius * 1.3) / STEP));
  const wobble = random() * Math.PI * 2;
  const round: Point[] = [];
  for (let k = 1; k < count; k += 1) {
    const t = -Math.PI + (k / count) * Math.PI * 2;
    const swell = b * (1 + 0.07 * Math.sin(t * 2 + wobble));
    const forward = a * (t + Math.PI) - c * Math.sin(t);
    const outward = swell * (1 + Math.cos(t));
    round.push([p[0] + d[0] * forward + n[0] * outward, p[1] + d[1] * forward + n[1] * outward]);
  }
  return [...points.slice(0, index + 1), ...round, ...points.slice(index + skip)];
}

/** The arrowhead at the line's end, following its last stretch: one stroke, wing to tip to wing. */
function arrowhead(line: readonly Point[]): Point[] {
  const tip = line[line.length - 1]!;
  const back = line[Math.max(0, line.length - 6)]!;
  const angle = Math.atan2(tip[1] - back[1], tip[0] - back[0]);
  const wing = (spread: number, length: number): Point => [
    tip[0] - Math.cos(angle + spread) * length,
    tip[1] - Math.sin(angle + spread) * length,
  ];
  const corners = [wing(0.52, 22), tip, wing(-0.48, 20)];
  const out: Point[] = [corners[0]!];
  for (let i = 1; i < corners.length; i += 1) {
    const a = corners[i - 1]!;
    const b = corners[i]!;
    for (let s = 1; s <= 8; s += 1) out.push([lerp(a[0], b[0], s / 8), lerp(a[1], b[1], s / 8)]);
  }
  return out;
}

function keysFor(line: readonly Point[]): number[] {
  const keys: number[] = [line[0]![1]];
  for (let i = 1; i < line.length; i += 1) {
    const [ax, ay] = line[i - 1]!;
    const [bx, by] = line[i]!;
    keys.push(Math.max(keys[i - 1]! + ACROSS * Math.hypot(bx - ax, by - ay), by));
  }
  return keys;
}

/** How many of the line's points are drawn when the reading position is at `reading`. */
export function drawnCount(keys: readonly number[], reading: number): number {
  let low = 0;
  let high = keys.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (keys[mid]! <= reading) low = mid + 1;
    else high = mid;
  }
  return low;
}
