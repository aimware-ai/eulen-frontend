import { describe, expect, it } from "vitest";
import { type Box, lineSpan, linesOf, readingPoint } from "./reading";

const box = (left: number, right: number, top: number, height = 20): Box => ({
  left,
  right,
  top,
  bottom: top + height,
});

/** Three lines of a page; the second is set in two pieces, one a little taller. */
const page = linesOf([box(0, 300, 0), box(120, 300, 28, 24), box(0, 120, 30), box(0, 180, 60)]);

describe("the lines of a page", () => {
  it("are its text's boxes, those side by side joined", () => {
    expect(page).toEqual([
      { left: 0, right: 300, top: 0, bottom: 20 },
      { left: 0, right: 300, top: 28, bottom: 52 },
      { left: 0, right: 180, top: 60, bottom: 80 },
    ]);
  });

  it("leave out boxes of no width, which a wrapped space makes", () => {
    expect(linesOf([box(40, 40, 0), box(0, 90, 30)])).toHaveLength(1);
  });

  it("are counted from one for the passage on them", () => {
    expect(lineSpan(page, [box(150, 300, 30), box(0, 60, 60)])).toEqual({ from: 2, to: 3 });
    expect(lineSpan(page, [box(0, 60, 0)])).toEqual({ from: 1, to: 1 });
    expect(lineSpan(page, [])).toBeNull();
    expect(lineSpan(page, [box(0, 60, 400)])).toBeNull();
  });
});

describe("a reader's eyes", () => {
  it("go along each line in turn, from the side the language starts on", () => {
    expect(readingPoint(page, 0, false)).toEqual({ x: 0, y: 10 });
    expect(readingPoint(page, 0.5, false)).toEqual({ x: 150, y: 40 });
    expect(readingPoint(page, 0, true)).toEqual({ x: 300, y: 10 });
  });

  it("stay on the last word once it is read, and are nowhere on an empty page", () => {
    const end = readingPoint(page, 2, false)!;
    expect(end.x).toBeCloseTo(180, 0);
    expect(end.y).toBe(70);
    expect(readingPoint([], 0.5, false)).toBeNull();
  });
});
