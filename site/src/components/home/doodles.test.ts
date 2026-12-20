import { describe, expect, it } from "vitest";
import { type Box, type DoodleLayout, type DoodleLines, doodleLines } from "./doodles";
import type { Point } from "../ink/ink";

/**
 * A section laid out as the closing is: Eulen, the words under it, the two actions under them, Start
 * free first in the reading direction.
 */
function layout(width: number, textWidth: number, primarySide: -1 | 1): DoodleLayout {
  const middle = width / 2;
  const eulen: Box = { x: middle - 50, y: 0, width: 100, height: 116 };
  const text: Box = { x: middle - textWidth / 2, y: 140, width: textWidth, height: 260 };
  const row = { y: 432, height: 48 };
  const primary: Box =
    primarySide < 0
      ? { ...row, x: middle - 132, width: 124 }
      : { ...row, x: middle + 8, width: 124 };
  const secondary: Box =
    primarySide < 0 ? { ...row, x: middle + 8, width: 96 } : { ...row, x: middle - 104, width: 96 };
  return { eulen, text, primary, secondary, left: -12, right: width + 12, primarySide };
}

const CASES = {
  "a wide page": layout(1200, 720, -1),
  "a phone": layout(350, 340, -1),
  "a wide page, right to left": layout(1200, 720, 1),
  "a phone, right to left": layout(350, 340, 1),
} as const;

/** The lines for a layout that has room for them. */
function drawn(page: DoodleLayout): DoodleLines {
  const lines = doodleLines(page);
  if (lines === null) throw new Error("expected room for the lines");
  return lines;
}

const inside = ([x, y]: Point, box: Box, margin = 0) =>
  x > box.x - margin &&
  x < box.x + box.width + margin &&
  y > box.y - margin &&
  y < box.y + box.height + margin;

describe("the closing's lines", () => {
  it("leave Eulen from two different points, at two different distances", () => {
    const { eulen } = CASES["a wide page"];
    const { arrow, star } = drawn(CASES["a wide page"]);
    expect(arrow.line[0]).toEqual([eulen.x - 14, eulen.y + eulen.height * 0.38]);
    expect(star.line[0]).toEqual([eulen.x + eulen.width + 32, eulen.y + eulen.height * 0.66]);
  });

  it.each(Object.entries(CASES))("on %s, go around the words and stay on the screen", (_, page) => {
    const { arrow, star } = drawn(page);
    for (const point of [...arrow.line, ...arrow.head, ...star.line, ...star.star]) {
      expect(inside(point, page.text, 4)).toBe(false);
      expect(inside(point, page.eulen)).toBe(false);
      expect(point[0]).toBeGreaterThanOrEqual(page.left);
      expect(point[0]).toBeLessThanOrEqual(page.right);
    }
  });

  it.each(Object.entries(CASES))("on %s, point an arrow straight at Start free", (_, page) => {
    const { arrow } = drawn(page);
    const { primary, primarySide } = page;
    const tip = arrow.line[arrow.line.length - 1]!;
    const edge = primarySide < 0 ? primary.x - 12 : primary.x + primary.width + 12;
    expect(tip).toEqual([edge, primary.y + primary.height / 2]);
    // The head's middle point is the tip, and both wings trail behind it, on the line's side.
    expect(arrow.head.some(([x, y]) => Math.hypot(x - tip[0], y - tip[1]) < 0.01)).toBe(true);
    for (const wing of [arrow.head[0]!, arrow.head[arrow.head.length - 1]!]) {
      expect(Math.sign(wing[0] - tip[0])).toBe(primarySide);
      expect(Math.hypot(wing[0] - tip[0], wing[1] - tip[1])).toBeGreaterThan(9);
    }
    for (const point of [...arrow.line, ...arrow.head]) expect(inside(point, primary)).toBe(false);
  });

  it.each(Object.entries(CASES))("on %s, end in a star beside Sign in", (_, page) => {
    const { star } = drawn(page);
    const { secondary, primarySide } = page;
    const xs = star.star.map(([x]) => x);
    const ys = star.star.map(([, y]) => y);
    const center: Point = [
      (Math.min(...xs) + Math.max(...xs)) / 2,
      (Math.min(...ys) + Math.max(...ys)) / 2,
    ];
    const outer = primarySide < 0 ? secondary.x + secondary.width : secondary.x;
    // On the far side of Sign in from Start free, close to it, and never over it.
    expect(Math.sign(center[0] - outer)).toBe(-primarySide);
    expect(Math.abs(center[0] - outer)).toBeLessThan(40);
    for (const point of [...star.line, ...star.star]) expect(inside(point, secondary)).toBe(false);
    // The line stops just short of the star.
    const end = star.line[star.line.length - 1]!;
    expect(Math.hypot(end[0] - center[0], end[1] - center[1])).toBeLessThan(24);
  });

  it("stay off the words at every width from the narrowest phone to a wide screen, in both directions", () => {
    for (let width = 320; width <= 1700; width += 23) {
      for (const side of [-1, 1] as const) {
        const page = layout(width, Math.min(width - 16, 720), side);
        const { arrow, star } = drawn(page);
        for (const point of [...arrow.line, ...arrow.head, ...star.line, ...star.star]) {
          expect(inside(point, page.text, 3)).toBe(false);
          expect(inside(point, page.primary)).toBe(false);
          expect(inside(point, page.secondary)).toBe(false);
        }
      }
    }
  });

  it("step aside when an action fills the width, or the words leave no margin", () => {
    const page = CASES["a phone"];
    const wideAction = { ...page.secondary, x: page.left + 2, width: page.right - page.left - 4 };
    expect(doodleLines({ ...page, secondary: wideAction })).toBeNull();
    expect(doodleLines({ ...page, primary: { ...page.primary, x: page.left + 4 } })).toBeNull();
    expect(doodleLines({ ...page, text: { ...page.text, x: page.left + 4 } })).toBeNull();
    expect(doodleLines(page)).not.toBeNull();
  });

  it("draw the same lines for the same layout", () => {
    expect(drawn(CASES["a phone"])).toEqual(drawn(CASES["a phone"]));
  });

  it("mirror their sides with the direction", () => {
    const ltr = drawn(CASES["a wide page"]);
    const rtl = drawn(CASES["a wide page, right to left"]);
    const middle = 600;
    expect(ltr.arrow.line.every(([x]) => x < middle)).toBe(true);
    expect(ltr.star.line.every(([x]) => x > middle)).toBe(true);
    expect(rtl.arrow.line.every(([x]) => x > middle)).toBe(true);
    expect(rtl.star.line.every(([x]) => x < middle)).toBe(true);
  });
});
