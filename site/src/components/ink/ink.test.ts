import { describe, expect, it } from "vitest";
import { type Point, ink, resample, seeded, spline } from "./ink";

const SQUARE: readonly Point[] = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
];

describe("spline", () => {
  it("passes through every point, from the first to the last", () => {
    const curve = spline(SQUARE);
    expect(curve[0]).toEqual([0, 0]);
    expect(curve[curve.length - 1]).toEqual([0, 100]);
    for (const [x, y] of SQUARE) {
      expect(curve.some(([cx, cy]) => Math.hypot(cx - x, cy - y) < 1e-6)).toBe(true);
    }
  });

  it("closed, comes back round to the first point", () => {
    const curve = spline(SQUARE, true);
    expect(curve[0]).toEqual([0, 0]);
    const end = curve[curve.length - 1]!;
    expect(Math.hypot(end[0], end[1])).toBeLessThan(1e-6);
    // The closing side is drawn too: points between the last corner and the first.
    expect(curve.some(([x, y]) => x < 1 && y > 10 && y < 90)).toBe(true);
  });
});

describe("resample", () => {
  it("spaces the points evenly along the curve", () => {
    const even = resample(
      [
        [0, 0],
        [10, 0],
        [10, 10],
      ],
      2.5,
    );
    expect(even).toHaveLength(9);
    for (let i = 1; i < even.length; i += 1) {
      const [ax, ay] = even[i - 1]!;
      const [bx, by] = even[i]!;
      expect(Math.abs(ax - bx) + Math.abs(ay - by)).toBeCloseTo(2.5, 6);
    }
  });
});

describe("ink", () => {
  it("draws the points as one closed outline", () => {
    const path = ink(resample(spline(SQUARE), 3), { size: 3, taper: [20, 4], seed: 1 });
    expect(path).toMatch(/^M[\d.-]+,[\d.-]+ Q/);
    expect(path.endsWith("Z")).toBe(true);
  });

  it("draws nothing for fewer than two points", () => {
    expect(ink([[0, 0]], { size: 3, taper: [0, 0], seed: 1 })).toBe("");
  });
});

describe("seeded", () => {
  it("repeats its stream for the same seed, and varies within it", () => {
    const first = seeded(3);
    const second = seeded(3);
    const draws = [first(), first(), first()];
    expect([second(), second(), second()]).toEqual(draws);
    expect(new Set(draws).size).toBe(3);
    for (const draw of draws) {
      expect(draw).toBeGreaterThanOrEqual(0);
      expect(draw).toBeLessThan(1);
    }
  });

  it("gives a different stream for a different seed", () => {
    expect(seeded(4)()).not.toBe(seeded(3)());
  });
});
