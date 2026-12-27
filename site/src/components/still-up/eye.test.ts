import { describe, expect, it } from "vitest";
import { type EyePlace, eyeDrawing } from "./eye";
import { WORD_SHAPES } from "./word-shapes";

const EYE: EyePlace = { cx: 100, cy: 0, hw: 20, hh: 80 };

/** The numbers of a curve that starts at one end, bends by one point and stops at the other end. */
function curve(path: string) {
  const [startX, startY, bendX, bendY, endX, endY] = [...path.matchAll(/-?\d+(?:\.\d+)?/g)].map(
    Number,
  );
  return { startX, startY, bendX, bendY, endX, endY, middle: (startY! + bendY!) / 2 };
}

describe("an eye", () => {
  it("shows all of its bar when open, and no line", () => {
    const { bar, open, lineOpacity } = eyeDrawing(EYE, 0, 0);
    expect(bar).toEqual({ x: 80, y: -80, width: 40, height: 160, rx: 20 });
    expect(curve(open).middle).toBe(-80);
    expect(lineOpacity).toBe(0);
  });

  it("shows none of its bar when shut, and its line instead", () => {
    const { open, lineOpacity } = eyeDrawing(EYE, 1, 0);
    expect(curve(open).middle).toBeGreaterThan(80);
    expect(lineOpacity).toBe(1);
  });

  it("closes down to a stroke level with it, so the letter joins as it did", () => {
    const { startY, bendY, endY } = curve(eyeDrawing({ ...EYE, floor: 30 }, 1, 0).open);
    expect([startY, bendY, endY]).toEqual([30, 30, 30]);
  });

  it("rests in a line that curves down and is content in one that curves up", () => {
    const resting = curve(eyeDrawing(EYE, 1, 0).line);
    const content = curve(eyeDrawing(EYE, 1, 1).line);
    expect(resting.bendY).toBeGreaterThan(resting.startY!);
    expect(content.bendY).toBeLessThan(content.startY!);
  });
});

describe("the eyes of a headline", () => {
  it.each(["en", "ar"] as const)("shut as a pair, two level lines of one length: %s", (locale) => {
    const [left, right] = WORD_SHAPES[locale].eyes.map((eye) => curve(eyeDrawing(eye, 1, 0).line));
    expect(left!.startY).toBe(right!.startY);
    expect(left!.bendY).toBe(right!.bendY);
    expect(left!.endX! - left!.startX!).toBeCloseTo(right!.endX! - right!.startX!, 1);
  });

  it("shut clear of the stroke that joins the last alef to its word", () => {
    const [joined] = WORD_SHAPES.ar.eyes;
    const { line, lineWidth } = eyeDrawing(joined, 1, 0);
    expect(curve(line).middle + lineWidth / 2).toBeLessThan(joined.floor!);
  });
});
