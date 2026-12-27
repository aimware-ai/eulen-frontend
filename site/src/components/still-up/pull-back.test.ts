import { describe, expect, it } from "vitest";
import { GROUND } from "../../../../src/components/eulen-character/geometry";
import { type Drawn, fallAt, type PullBack, pullBackAt } from "./pull-back";

const wide: PullBack = {
  width: 1440,
  letters: [
    { cx: 480, cy: 210, hw: 24, hh: 90 },
    { cx: 546, cy: 210, hw: 24, hh: 90 },
  ],
  meet: { x: 720, y: 420 },
  stand: { x: 320, y: 900, scale: 0.85 },
  cover: 9,
};
/** A phone's: the silhouette that covers so tall and narrow a stage has eyes wider apart than it is. */
const narrow: PullBack = {
  width: 390,
  letters: [
    { cx: 200, cy: 160, hw: 15, hh: 55 },
    { cx: 240, cy: 160, hw: 15, hh: 55 },
  ],
  meet: { x: 195, y: 390 },
  stand: { x: 120, y: 844, scale: 0.5 },
  cover: 8,
};

/** The whole scroll, a hundredth at a time. */
const steps = Array.from({ length: 101 }, (_, index) => index / 100);

/** Where the eyes are on the stage. */
const eyesOn = ({ x, y, scale, eyes }: Drawn) =>
  eyes.map((eye) => ({
    cx: x + eye.cx * scale,
    cy: y + eye.cy * scale,
    hw: eye.hw * scale,
    hh: eye.hh * scale,
  }));

describe("the hero's pull back", () => {
  it.each([wide, narrow])("opens with the eyes exactly where their letters are", (move) => {
    const off = eyesOn(pullBackAt(0, move)).flatMap((eye, index) =>
      (["cx", "cy", "hw", "hh"] as const).map((key) => eye[key] - move.letters[index]![key]),
    );
    expect(Math.max(...off.map(Math.abs))).toBeLessThan(1e-6);
  });

  it.each([wide, narrow])("ends with the figure standing in its place, at its size", (move) => {
    const end = pullBackAt(1, move);
    expect(end.scale).toBeCloseTo(move.stand.scale, 6);
    expect(end.x + GROUND.x * end.scale).toBeCloseTo(move.stand.x, 4);
    expect(end.y + GROUND.y * end.scale).toBeCloseTo(move.stand.y, 4);
    expect(end.figure).toBe(1);
  });

  it.each([wide, narrow])("never loses an eye off the side of the stage", (move) => {
    const lost = steps.filter((p) =>
      eyesOn(pullBackAt(p, move)).some((eye) => eye.cx < eye.hw || eye.cx + eye.hw > move.width),
    );
    expect(lost).toEqual([]);
  });

  it("only ever draws back", () => {
    const scales = steps.map((p) => pullBackAt(p, wide).scale);
    expect(scales).toEqual(scales.toSorted((a, b) => b - a));
  });
});

describe("the letters", () => {
  it("hold still at the top of the page, and are gone before the view draws back", () => {
    for (let n = 0; n < 20; n += 1) {
      expect(fallAt(0, n).y).toBe(0);
      expect(fallAt(0.4, n).y).toBeGreaterThan(1.2);
    }
  });
});
