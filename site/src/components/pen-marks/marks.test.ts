import { describe, expect, it } from "vitest";
import { ring } from "./strokes";
import { arrow, feather, markStrokes, numeral, star, strike } from "./marks";

const box = { x: 100, y: 200, width: 24, height: 24 };

const bounds = (strokes: readonly (readonly (readonly [number, number])[])[]) => {
  const points = strokes.flat();
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
};

describe("About's pen marks", () => {
  it("draw a star of three strokes, within its slot, the same on every visit", () => {
    const strokes = star(box, 7);
    expect(strokes).toHaveLength(3);
    const drawn = bounds(strokes);
    expect(drawn.left).toBeGreaterThanOrEqual(box.x - 2);
    expect(drawn.right).toBeLessThanOrEqual(box.x + box.width + 2);
    expect(drawn.top).toBeGreaterThanOrEqual(box.y - 2);
    expect(drawn.bottom).toBeLessThanOrEqual(box.y + box.height + 2);
    expect(star(box, 7)).toEqual(strokes);
  });

  it("stand a feather past the word's end, leaning the way the line reads", () => {
    const word = { x: 300, y: 100, width: 60, height: 30 };
    const drawn = (forward: 1 | -1) =>
      bounds(markStrokes({ kind: "feather", box: word, lines: [], forward, seed: 3 }));
    expect(drawn(1).left).toBeGreaterThan(word.x + word.width);
    expect(drawn(-1).right).toBeLessThan(word.x);
    // It rises above the word's line, standing on its baseline.
    for (const side of [drawn(1), drawn(-1)]) {
      expect(side.top).toBeLessThan(word.y);
      expect(side.bottom).toBeLessThanOrEqual(word.y + word.height);
    }
    expect(feather(0, 0, 40, 1, 2)).toHaveLength(4);
  });

  it("ring a large heading's word without reaching far into the words beside it", () => {
    const word = { x: 400, y: 100, width: 220, height: 80 };
    const drawn = bounds(markStrokes({ kind: "ring", box: word, lines: [], forward: 1, seed: 5 }));
    const moments = bounds(ring(word, 5));
    // It still goes round the word, but well nearer it at each end than the plain ring at this size.
    expect(drawn.left).toBeLessThan(word.x);
    expect(drawn.right).toBeGreaterThan(word.x + word.width);
    expect(drawn.left - moments.left).toBeGreaterThan(12);
    expect(moments.right - drawn.right).toBeGreaterThan(12);
  });

  it("put the brace in the margin before the list, on the side the page reads from", () => {
    const list = { x: 200, y: 50, width: 300, height: 120 };
    const ltr = bounds(markStrokes({ kind: "brace", box: list, lines: [], forward: 1, seed: 1 }));
    expect(ltr.right).toBeLessThan(list.x);
    const rtl = bounds(markStrokes({ kind: "brace", box: list, lines: [], forward: -1, seed: 1 }));
    expect(rtl.left).toBeGreaterThan(list.x + list.width);
  });

  it("underline each line the marked words run across", () => {
    const lines = [
      { x: 10, y: 10, width: 100, height: 20 },
      { x: 0, y: 40, width: 60, height: 20 },
    ];
    const strokes = markStrokes({ kind: "underline", box: lines[0]!, lines, forward: 1, seed: 9 });
    expect(strokes).toHaveLength(4);
  });

  it("write each step's number, 1 to 8 and ١ to ٨, within its slot", () => {
    const slot = { x: 0, y: 0, width: 44, height: 40 };
    for (const script of ["latin", "arabic"] as const) {
      for (const digit of [1, 2, 3, 4, 5, 6, 7, 8]) {
        const strokes = numeral(slot, digit, script, digit);
        expect(strokes.length).toBeGreaterThan(0);
        const drawn = bounds(strokes);
        expect(drawn.left).toBeGreaterThanOrEqual(-2);
        expect(drawn.right).toBeLessThanOrEqual(slot.width + 2);
        expect(drawn.top).toBeGreaterThanOrEqual(-3);
        expect(drawn.bottom).toBeLessThanOrEqual(slot.height + 3);
      }
    }
    // A step past the eighth has no digit to draw rather than a wrong one.
    expect(numeral(slot, 9, "latin", 1)).toEqual([]);
  });

  it("draw the arrow up from before the address, its tip just short of it", () => {
    const address = { x: 300, y: 100, width: 320, height: 44 };
    const [ltrShaft] = arrow(address, 1, 4);
    const ltrTip = ltrShaft!.at(-1)!;
    expect(ltrTip[0]).toBeLessThan(address.x);
    expect(ltrTip[0]).toBeGreaterThan(address.x - 16);
    expect(bounds([ltrShaft!]).left).toBeLessThan(address.x - 40);
    const [rtlShaft] = arrow(address, -1, 4);
    const rtlTip = rtlShaft!.at(-1)!;
    expect(rtlTip[0]).toBeGreaterThan(address.x + address.width);
    expect(bounds([rtlShaft!]).right).toBeGreaterThan(address.x + address.width + 40);
    expect(arrow(address, 1, 4)).toHaveLength(3);
  });

  it("strike out every line the marked words run across", () => {
    const lines = [
      { x: 10, y: 10, width: 200, height: 20 },
      { x: 10, y: 40, width: 80, height: 20 },
    ];
    const strokes = markStrokes({ kind: "strike", box: lines[0]!, lines, forward: 1, seed: 6 });
    expect(strokes).toHaveLength(2);
    expect(strokes[1]!.every(([, y]) => y > 40 && y < 60)).toBe(true);
  });

  it("strike a plan's name through its middle, a little past both ends, either way it reads", () => {
    const name = { x: 200, y: 40, width: 50, height: 22 };
    for (const forward of [1, -1] as const) {
      const strokes = strike(name, forward, 6);
      expect(strokes).toHaveLength(1);
      const drawn = bounds(strokes);
      expect(drawn.left).toBeLessThan(name.x);
      expect(drawn.right).toBeGreaterThan(name.x + name.width);
      expect(drawn.left).toBeGreaterThan(name.x - 8);
      expect(drawn.right).toBeLessThan(name.x + name.width + 8);
      expect(drawn.top).toBeGreaterThan(name.y + name.height * 0.25);
      expect(drawn.bottom).toBeLessThan(name.y + name.height * 0.8);
      // It starts on the side the line is read from.
      const first = strokes[0]![0]!;
      expect(forward > 0 ? first[0] < name.x : first[0] > name.x + name.width).toBe(true);
    }
    expect(markStrokes({ kind: "strike", box: name, lines: [], forward: 1, seed: 6 })).toEqual(
      strike(name, 1, 6),
    );
  });
});
