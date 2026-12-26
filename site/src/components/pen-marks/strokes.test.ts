import { describe, expect, it } from "vitest";
import type { Point } from "../ink/ink";
import { brace, ring, underlines } from "./strokes";

const button = { x: 400, y: 300, width: 60, height: 32 };
const span = (stroke: Point[]) => Math.abs(stroke[stroke.length - 1]![0] - stroke[0]![0]);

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
