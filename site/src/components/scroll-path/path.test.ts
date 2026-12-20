import { describe, expect, it } from "vitest";
import type { Point } from "../ink/ink";
import { type Box, type PathLayout, type Row, drawnCount, scrollPath } from "./path";

/** Moments as laid out on a wide screen: words and window side by side, alternating sides. */
function wide(endSide: -1 | 1): PathLayout {
  const width = 1440;
  const mirror = (box: Box): Box => (endSide > 0 ? box : { ...box, x: width - box.x - box.width });
  const rows: Row[] = Array.from({ length: 5 }, (_, index) => {
    const top = 2033 + index * 511;
    const wordsFirst = index % 2 === 0;
    const words = mirror({ x: wordsFirst ? 173 : 689, y: top + 110, width: 427, height: 160 });
    const window = mirror({
      x: wordsFirst ? 689 : 173,
      y: top,
      width: wordsFirst ? 578 : 427,
      height: 374,
    });
    const side: -1 | 1 = wordsFirst === endSide > 0 ? -1 : 1;
    return { words, window, side };
  });
  return {
    start: [endSide > 0 ? 1281 : 159, 1192],
    head: mirror({ x: 115, y: 1330, width: 490, height: 286 }),
    rows,
    endSide,
    left: 6,
    right: width - 6,
  };
}

/** Moments on a phone: each moment's words above its window, the margins narrow. */
function narrow(): PathLayout {
  const rows: Row[] = Array.from({ length: 5 }, (_, index) => {
    const top = 2063 + index * 577;
    return {
      words: { x: 23, y: top, width: 344, height: 130 },
      window: { x: 23, y: top + 159, width: 344, height: 346 },
      side: index % 2 === 0 ? -1 : 1,
    };
  });
  return {
    start: [375, 1414],
    head: { x: 23, y: 1493, width: 344, height: 179 },
    rows,
    endSide: 1,
    left: 6,
    right: 384,
  };
}

const CASES = {
  "a wide screen": wide(1),
  "a wide screen, right to left": wide(-1),
  "a phone": narrow(),
} as const;

const inside = ([x, y]: Point, box: Box, margin: number) =>
  x > box.x - margin &&
  x < box.x + box.width + margin &&
  y > box.y - margin &&
  y < box.y + box.height + margin;

function drawn(layout: PathLayout) {
  const path = scrollPath(layout);
  if (path === null) throw new Error("expected a path for this layout");
  return path;
}

/** Which side of the line through p and q the point r lies on. */
const turn = (p: Point, q: Point, r: Point) =>
  Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));

/** Whether the segments a–b and c–d cross. */
const cross = (a: Point, b: Point, c: Point, d: Point) =>
  turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;

/** How many times the line crosses itself: each loop crosses once. */
function crossings(line: readonly Point[]): number {
  let count = 0;
  for (let i = 0; i < line.length - 1; i += 1) {
    for (let j = i + 2; j < Math.min(line.length - 1, i + 200); j += 1) {
      if (cross(line[i]!, line[i + 1]!, line[j]!, line[j + 1]!)) count += 1;
    }
  }
  return count;
}

describe("the path down from the hero", () => {
  it.each(Object.entries(CASES))("on %s, starts where the pen sets down", (_, layout) => {
    expect(drawn(layout).line[0]).toEqual(layout.start);
  });

  it.each(Object.entries(CASES))(
    "on %s, ends with its tip above the last window's middle, pointing down at it",
    (_, layout) => {
      const { line, head } = drawn(layout);
      const last = layout.rows[layout.rows.length - 1]!;
      const before = layout.rows[layout.rows.length - 2]!;
      const top = Math.min(last.words.y, last.window.y);
      const above = Math.max(
        before.words.y + before.words.height,
        before.window.y + before.window.height,
      );
      const tip = line[line.length - 1]!;
      expect(tip[0]).toBeCloseTo(last.window.x + last.window.width / 2, 6);
      expect(tip[1]).toBeCloseTo(top - (top - above) * 0.62, 6);
      // The head's middle point is the tip, and both its wings are above it.
      expect(head.some(([x, y]) => Math.hypot(x - tip[0], y - tip[1]) < 0.01)).toBe(true);
      expect(head[0]![1]).toBeLessThan(tip[1]);
      expect(head[head.length - 1]![1]).toBeLessThan(tip[1]);
    },
  );

  it.each(Object.entries(CASES))(
    "on %s, never crosses a moment's words or window, nor the opening words, and stays on the screen",
    (_, layout) => {
      const { line, head } = drawn(layout);
      for (const point of [...line, ...head]) {
        for (const row of layout.rows) {
          expect(inside(point, row.words, 4)).toBe(false);
          expect(inside(point, row.window, 4)).toBe(false);
        }
        expect(inside(point, layout.head, 4)).toBe(false);
        expect(point[0]).toBeGreaterThanOrEqual(layout.left);
        expect(point[0]).toBeLessThanOrEqual(layout.right);
      }
    },
  );

  it.each(Object.entries(CASES))("on %s, loops round itself along the way", (_, layout) => {
    expect(crossings(drawn(layout).line)).toBeGreaterThanOrEqual(2);
  });

  it("begins on the reading end's side, so it mirrors from right to left", () => {
    expect(drawn(CASES["a wide screen"]).line[0]![0]).toBeGreaterThan(720);
    expect(drawn(CASES["a wide screen, right to left"]).line[0]![0]).toBeLessThan(720);
  });

  it("draws the same line for the same layout", () => {
    expect(drawn(CASES["a phone"])).toEqual(drawn(CASES["a phone"]));
  });

  it("draws nothing without at least two moments", () => {
    expect(scrollPath({ ...CASES["a phone"], rows: CASES["a phone"].rows.slice(0, 1) })).toBeNull();
  });
});

describe("drawing it as the page scrolls", () => {
  const { line, keys } = drawn(CASES["a wide screen"]);

  it("asks the reading position to have reached each point, and always moves on", () => {
    keys.forEach((key, index) => {
      expect(key).toBeGreaterThanOrEqual(line[index]![1]);
    });
    for (let index = 1; index < keys.length; index += 1) {
      expect(keys[index]).toBeGreaterThan(keys[index - 1]!);
    }
  });

  it("draws none of it before the pen sets down, more as the page scrolls, and all of it at the end", () => {
    expect(drawnCount(keys, line[0]![1] - 1)).toBe(0);
    let before = 0;
    for (let reading = line[0]![1]; reading < keys[keys.length - 1]! + 10; reading += 97) {
      const count = drawnCount(keys, reading);
      expect(count).toBeGreaterThanOrEqual(before);
      before = count;
    }
    expect(drawnCount(keys, keys[keys.length - 1]!)).toBe(line.length);
    expect(drawnCount(keys, Infinity)).toBe(line.length);
  });
});
