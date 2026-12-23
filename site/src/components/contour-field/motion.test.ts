import { describe, expect, it } from "vitest";
import { durationMs, easeArrival, type Spring, springAtRest, stepSpring } from "./motion";

describe("stepSpring", () => {
  it("closes on its target without passing it", () => {
    const spring: Spring = { value: 0, velocity: 0 };
    let highest = 0;
    for (let frame = 0; frame < 120; frame++) {
      stepSpring(spring, 1, 14, 1 / 60);
      highest = Math.max(highest, spring.value);
    }
    expect(highest).toBeLessThanOrEqual(1 + 1e-9);
    expect(springAtRest(spring, 1)).toBe(true);
  });

  it("takes a long frame in pieces and lands where many short ones would", () => {
    const long: Spring = { value: 0, velocity: 0 };
    const short: Spring = { value: 0, velocity: 0 };
    stepSpring(long, 1, 14, 0.25);
    for (let frame = 0; frame < 30; frame++) stepSpring(short, 1, 14, 0.25 / 30);
    expect(long.value).toBeCloseTo(short.value, 2);
    expect(long.value).toBeLessThan(1);
  });

  it("does nothing for no time, or time running backwards", () => {
    const spring: Spring = { value: 0.3, velocity: 0.2 };
    stepSpring(spring, 1, 14, 0);
    stepSpring(spring, 1, 14, -1);
    expect(spring).toEqual({ value: 0.3, velocity: 0.2 });
  });
});

describe("springAtRest", () => {
  it("measures rest against the value's own size", () => {
    expect(springAtRest({ value: 100.5, velocity: 0 }, 100, 1)).toBe(false);
    expect(springAtRest({ value: 100.5, velocity: 0 }, 100, 1000)).toBe(true);
  });
});

describe("easeArrival", () => {
  it("runs from 0 to 1, quick at first, and holds outside its span", () => {
    expect(easeArrival(0)).toBe(0);
    expect(easeArrival(1)).toBe(1);
    expect(easeArrival(0.5)).toBeGreaterThan(0.5);
    expect(easeArrival(-1)).toBe(0);
    expect(easeArrival(2)).toBe(1);
  });
});

describe("durationMs", () => {
  it("reads milliseconds and seconds", () => {
    expect(durationMs("1800ms", 0)).toBe(1800);
    expect(durationMs(" 1.8s ", 0)).toBe(1800);
    expect(durationMs(".5S", 0)).toBe(500);
  });

  it("falls back on anything else", () => {
    expect(durationMs("", 1200)).toBe(1200);
    expect(durationMs("fast", 1200)).toBe(1200);
    expect(durationMs("12px", 1200)).toBe(1200);
  });
});
