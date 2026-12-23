import { describe, expect, it } from "vitest";
import type { Point } from "../ink/ink";
import {
  type Note,
  brace,
  drawnStrokes,
  noteStart,
  numeral,
  numeralWidth,
  ring,
  underlines,
} from "./notes";

const button = { x: 400, y: 300, width: 60, height: 32 };
const points = (strokes: Point[][]) => strokes.flat();
const span = (stroke: Point[]) => Math.abs(stroke[stroke.length - 1]![0] - stroke[0]![0]);
const centre = (stroke: Point[]) => stroke.reduce((sum, [x]) => sum + x, 0) / stroke.length;

describe("the student's marks", () => {
  it("ring the button all round, clear of it, its ends overlapping and not closing", () => {
    const [stroke] = ring(button, 71);
    const cx = button.x + button.width / 2;
    const cy = button.y + button.height / 2;
    for (const [x, y] of stroke!) {
      const inside =
        x > button.x && x < button.x + button.width && y > button.y && y < button.y + button.height;
      expect(inside).toBe(false);
    }
    const angles = stroke!.map(([x, y]) => Math.atan2(y - cy, x - cx));
    let turned = 0;
    for (let i = 1; i < angles.length; i += 1) {
      let step = angles[i]! - angles[i - 1]!;
      if (step > Math.PI) step -= Math.PI * 2;
      if (step < -Math.PI) step += Math.PI * 2;
      turned += step;
    }
    expect(turned).toBeGreaterThan(Math.PI * 2);
    const [first, last] = [stroke![0]!, stroke![stroke!.length - 1]!];
    expect(Math.hypot(first[0] - last[0], first[1] - last[1])).toBeGreaterThan(1);
  });

  it("underline each line of the words twice, beneath them, in the reading direction", () => {
    const runs = [
      { x: 100, y: 50, width: 120, height: 20 },
      { x: 20, y: 74, width: 60, height: 20 },
    ];
    for (const forward of [1, -1] as const) {
      const strokes = underlines(runs, forward, 72);
      expect(strokes).toHaveLength(4);
      strokes.forEach((stroke, index) => {
        const run = runs[Math.floor(index / 2)]!;
        for (const [, y] of stroke) expect(y).toBeGreaterThan(run.y + run.height - 1);
        const [start, end] = [stroke[0]!, stroke[stroke.length - 1]!];
        expect(Math.sign(end[0] - start[0])).toBe(forward);
      });
      const [full, short] = [strokes[0]!, strokes[1]!];
      expect(span(short)).toBeLessThan(span(full));
    }
  });

  it.each([
    ["latin", 1],
    ["arabic", -1],
  ] as const)(
    "write the %s numeral and its period beside the line, within its width",
    (script, forward) => {
      const height = 16;
      const edge = 200;
      const width = numeralWidth(height, script);
      const strokes = numeral(edge, 100, height, script, forward, 73);
      expect(strokes).toHaveLength(2);
      const low = forward > 0 ? edge - width - 2 : edge - 2;
      const high = forward > 0 ? edge + 2 : edge + width + 2;
      for (const [x, y] of points(strokes)) {
        expect(x).toBeGreaterThanOrEqual(low);
        expect(x).toBeLessThanOrEqual(high);
        expect(y).toBeGreaterThan(98);
        expect(y).toBeLessThan(100 + height + 3);
      }
      // The period sits next to the line, after the numeral in the reading direction.
      const dot = strokes[1]!;
      const digit = strokes[0]!;
      expect(Math.sign(centre(dot) - centre(digit))).toBe(forward);
    },
  );

  it("brace the run in the margin, its point facing out", () => {
    for (const outward of [1, -1] as const) {
      const [stroke] = brace(300, 100, 180, outward, 74);
      const [start, end] = [stroke![0]!, stroke![stroke!.length - 1]!];
      expect(start[1]).toBeCloseTo(100, 0);
      expect(end[1]).toBeCloseTo(180, 0);
      const tip = stroke!.reduce((far, point) =>
        (point[0] - 300) * outward > (far[0] - 300) * outward ? point : far,
      );
      expect(tip[1]).toBeGreaterThan(130);
      expect(tip[1]).toBeLessThan(150);
      expect((tip[0] - 300) * outward).toBeGreaterThan(6);
    }
  });
});

describe("drawing a mark as the page scrolls", () => {
  const note: Note = {
    strokes: [
      [
        [0, 0],
        [1, 0],
        [2, 0],
        [3, 0],
      ],
      [
        [0, 1],
        [1, 1],
      ],
    ],
    start: 1000,
    span: 120,
  };

  it("draws nothing before its start, the strokes in order, then all of it", () => {
    expect(drawnStrokes(note, 900)).toEqual([]);
    expect(drawnStrokes(note, 1000)).toEqual([]);
    const half = drawnStrokes(note, 1060);
    expect(half).toEqual([note.strokes[0]!.slice(0, 3)]);
    expect(drawnStrokes(note, 1120)).toEqual(note.strokes);
    expect(drawnStrokes(note, Number.POSITIVE_INFINITY)).toEqual(note.strokes);
  });

  it("starts once the line has been drawn down to it, never before the reading reaches it", () => {
    const line: Point[] = [
      [0, 0],
      [0, 100],
      [200, 120],
      [200, 300],
    ];
    const keys = [0, 100, 160, 300];
    expect(noteStart(line, keys, 110)).toBe(160);
    expect(noteStart(line, keys, 50)).toBe(100);
    expect(noteStart(line, keys, 400)).toBe(400);
  });
});
