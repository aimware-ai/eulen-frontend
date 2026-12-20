import { describe, expect, it } from "vitest";
import { bridgeFrame, innerBox } from "./pose";

/** The large character's box (9 rem at 16 px), with its focus point placed at `focusY` on screen. */
function sourceAt(left: number, focusY: number) {
  const width = 144;
  const unit = width / 602;
  return { left, top: focusY - (380 + 60) * unit, width };
}

describe("bridgeFrame", () => {
  const screens = [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
    { width: 2560, height: 1080 },
  ] as const;
  /** The next section's top, this far below the focus point. */
  const gap = 1100;

  it("starts as the character itself, exactly where it stands in its window", () => {
    const viewport = screens[0];
    const source = sourceAt(980, viewport.height * 0.6);
    const frame = bridgeFrame(viewport, source, source.top + gap);
    expect(frame.progress).toBe(0);
    expect(frame.left).toBeCloseTo(source.left, 6);
    expect(frame.top).toBeCloseTo(source.top, 6);
    expect(frame.width).toBeCloseTo(source.width, 6);
  });

  it("before the approach, it is the character where it stands, wherever the page is", () => {
    const viewport = screens[0];
    const source = sourceAt(300, viewport.height * 0.9);
    const frame = bridgeFrame(viewport, source, source.top + gap);
    expect(frame.progress).toBe(0);
    expect(frame.width).toBe(source.width);
    expect(frame.top).toBeCloseTo(source.top, 6);
  });

  it("only grows as the visitor scrolls on", () => {
    const viewport = screens[0];
    const widths: number[] = [];
    for (let scrolled = 0; scrolled <= 1200; scrolled += 20) {
      const source = sourceAt(980, viewport.height * 0.6 - scrolled);
      widths.push(bridgeFrame(viewport, source, source.top + gap).width);
    }
    expect(widths.every((width, i) => i === 0 || width >= widths[i - 1]!)).toBe(true);
  });

  it("covers the whole screen with its body just as the next section reaches the screen's foot", () => {
    for (const viewport of screens) {
      // Scrolled until the next section's top is at the screen's foot.
      const focusY = viewport.height - gap;
      const source = sourceAt(viewport.width * 0.7, focusY);
      const nextTop = viewport.height;
      const frame = bridgeFrame(viewport, { ...source, top: source.top }, nextTop);
      expect(frame.progress).toBeCloseTo(1, 6);
      const inner = innerBox(frame);
      expect(inner.left).toBeLessThanOrEqual(0);
      expect(inner.top).toBeLessThanOrEqual(0);
      expect(inner.right).toBeGreaterThanOrEqual(viewport.width);
      expect(inner.bottom).toBeGreaterThanOrEqual(viewport.height);
    }
  });

  it("holds its cover while the next section rises over it", () => {
    const viewport = screens[1];
    const source = sourceAt(200, -900);
    const end = bridgeFrame(viewport, source, source.top + gap);
    const later = bridgeFrame(
      viewport,
      { ...source, top: source.top - 300 },
      source.top - 300 + gap,
    );
    expect(end.progress).toBe(1);
    expect(later.progress).toBe(1);
    expect(later.width).toBeCloseTo(end.width, 6);
  });
});
