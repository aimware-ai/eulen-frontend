import { describe, expect, it } from "vitest";
import { distanceField, softenFar } from "./distance";

/** The distance each cell would have, found the slow way: every cell against every inside cell. */
function bruteForce(inside: Uint8Array, width: number, height: number): number[] {
  const sources: [number, number][] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) if (inside[y * width + x] !== 0) sources.push([x, y]);
  }
  const result: number[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let best = Infinity;
      for (const [sx, sy] of sources) best = Math.min(best, Math.hypot(x - sx, y - sy));
      result.push(best);
    }
  }
  return result;
}

/** A repeatable stream of numbers in [0, 1), so a failing grid can be made again. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}

describe("distanceField", () => {
  it("measures straight and diagonal distances from one inside cell", () => {
    const inside = new Uint8Array(25);
    inside[12] = 1;
    const field = distanceField(inside, 5, 5);
    expect(field[12]).toBe(0);
    expect(field[13]).toBe(1);
    expect(field[0]).toBeCloseTo(Math.SQRT2 * 2, 6);
    expect(field[4]).toBeCloseTo(Math.SQRT2 * 2, 6);
    expect(field[2]).toBe(2);
  });

  it("matches the exact distance on grids of every shape", () => {
    for (const [width, height, seed] of [
      [1, 1, 1],
      [1, 9, 2],
      [9, 1, 3],
      [13, 7, 4],
      [31, 23, 5],
    ] as const) {
      const next = random(seed);
      const inside = new Uint8Array(width * height);
      for (let i = 0; i < inside.length; i++) inside[i] = next() < 0.08 ? 1 : 0;
      inside[0] = 1;
      const field = distanceField(inside, width, height);
      const expected = bruteForce(inside, width, height);
      for (let i = 0; i < expected.length; i++) expect(field[i]).toBeCloseTo(expected[i]!, 4);
    }
  });

  it("is far from everything when nothing is inside", () => {
    const field = distanceField(new Uint8Array(12), 4, 3);
    for (const value of field) expect(value).toBeGreaterThan(1e6);
  });

  it("refuses a grid whose marks do not fit its sides", () => {
    expect(() => distanceField(new Uint8Array(5), 2, 3)).toThrow(RangeError);
    expect(() => distanceField(new Uint8Array(0), 0, 0)).toThrow(RangeError);
  });
});

describe("softenFar", () => {
  it("leaves the field as it is near the outline", () => {
    const inside = new Uint8Array(41 * 41);
    inside[20 * 41 + 20] = 1;
    const field = distanceField(inside, 41, 41);
    const soft = softenFar(field, 41, 41, 4, 6, 12);
    const near = [...field.keys()].filter((i) => field[i]! <= 6);
    expect(near.length).toBeGreaterThan(100);
    expect(near.map((i) => soft[i])).toEqual(near.map((i) => field[i]));
  });

  it("rounds the crease between two outlines and keeps the distance's slope", () => {
    // Two points: their rings meet in a crease along the line midway between them.
    const width = 81;
    const height = 61;
    const inside = new Uint8Array(width * height);
    inside[30 * width + 30] = 1;
    inside[30 * width + 50] = 1;
    const field = distanceField(inside, width, height);
    const soft = softenFar(field, width, height, 5, 0, 1);
    const at = (values: Float32Array, x: number, y: number) => values[y * width + x]!;
    // On the crease, far above it: lowered by the rounding, never raised.
    expect(at(soft, 40, 5)).toBeLessThan(at(field, 40, 5));
    // Away from the crease the distance still climbs about one cell per cell.
    const slope = at(soft, 10, 30) - at(soft, 11, 30);
    expect(slope).toBeGreaterThan(0.8);
    expect(slope).toBeLessThan(1.2);
  });

  it("keeps a field that climbs to the edge climbing at the same rate, edges included", () => {
    // Distance from a column of inside cells along the left edge: a straight ramp across the grid.
    const width = 60;
    const height = 9;
    const inside = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) inside[y * width] = 1;
    const field = distanceField(inside, width, height);
    const soft = softenFar(field, width, height, 12, 0, 1);
    const row = 4 * width;
    const steps = Array.from({ length: width - 1 }, (_, x) => soft[row + x + 1]! - soft[row + x]!);
    for (const step of steps) expect(step).toBeCloseTo(1, 4);
  });

  it("keeps a flat field flat", () => {
    const flat = new Float32Array(30 * 20).fill(7);
    const soft = softenFar(flat, 30, 20, 3, 0, 1);
    for (const value of soft) expect(value).toBeCloseTo(7, 5);
  });
});
