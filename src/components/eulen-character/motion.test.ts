import { describe, expect, it } from "vitest";
import {
  AMBIENT_BRIEF_MS,
  ambientActive,
  ambientOffset,
  ambientStrength,
  blinkClosure,
  BLINK_MS,
  blinkTimes,
  entranceOffset,
  gazeToward,
  springsAt,
  springsAtRest,
  springTempo,
  stepSprings,
  targetPose,
} from "./motion";
import { POSE_KEYS, STATES } from "./states";

describe("the springs", () => {
  it("carry a pose to its target without overshooting, and come to rest", () => {
    const springs = springsAt(STATES.idle.pose);
    const target = STATES.sleeping.pose;
    let lastLid = springs.value.lidLeft;
    for (let frame = 0; frame < 240; frame += 1) {
      stepSprings(springs, target, 1 / 60, STATES.sleeping.tempo);
      // Critically damped: always moving toward the target, never past it.
      expect(springs.value.lidLeft).toBeGreaterThanOrEqual(lastLid - 1e-9);
      expect(springs.value.lidLeft).toBeLessThanOrEqual(1 + 1e-9);
      lastLid = springs.value.lidLeft;
    }
    expect(springsAtRest(springs, target)).toBe(true);
  });

  it("take a new target mid-way from where they are, without a jump", () => {
    const springs = springsAt(STATES.idle.pose);
    for (let frame = 0; frame < 6; frame += 1)
      stepSprings(springs, STATES.thinking.pose, 1 / 60, 1);
    const before = { ...springs.value };
    stepSprings(springs, STATES.working.pose, 1 / 60, 1);
    // One frame's step, in each value's own units: degrees, drawing units, or a share of the range.
    const limit = { tilt: 1, lift: 1, squash: 0.01 } as Partial<
      Record<(typeof POSE_KEYS)[number], number>
    >;
    for (const key of POSE_KEYS)
      expect(Math.abs(springs.value[key] - before[key])).toBeLessThan(limit[key] ?? 0.1);
  });

  it("cannot be flung by one long frame", () => {
    const springs = springsAt(STATES.idle.pose);
    stepSprings(springs, STATES.thinking.pose, 5, 1);
    expect(springs.value.gazeY).toBeGreaterThanOrEqual(STATES.thinking.pose.gazeY - 1e-6);
    expect(springs.value.gazeY).toBeLessThanOrEqual(STATES.idle.pose.gazeY);
  });
});

/** Where a listening character looks across, `ms` into the state. */
function listeningLook(ms: number): number {
  return ambientOffset("listening", ms, 1).gazeX;
}

describe("a state's own motion", () => {
  it("settles still within 5 s when brief (WCAG 2.2.2), and keeps going when it loops", () => {
    expect(AMBIENT_BRIEF_MS).toBeLessThan(5_000);
    expect(ambientStrength(0, false)).toBe(1);
    expect(ambientStrength(AMBIENT_BRIEF_MS, false)).toBe(0);
    expect(ambientActive(AMBIENT_BRIEF_MS, false)).toBe(false);
    expect(ambientStrength(60_000, true)).toBe(1);
    expect(ambientActive(60_000, true)).toBe(true);
  });

  it("eases into stillness rather than stopping", () => {
    const values = [650, 450, 250, 50].map((before) =>
      ambientStrength(AMBIENT_BRIEF_MS - before, false),
    );
    for (let index = 1; index < values.length; index += 1)
      expect(values[index]).toBeLessThan(values[index - 1]!);
  });

  it("has come to rest, springs and all, within 5 s of the state arriving", () => {
    for (const state of [
      "idle",
      "thinking",
      "working",
      "sleeping",
      "completed",
      "failed",
    ] as const) {
      const springs = springsAt(STATES.idle.pose);
      let target = targetPose(state, 0, 1, null, 1);
      for (let at = 0; at <= 5_000; at += 1_000 / 60) {
        target = targetPose(state, at, ambientStrength(at, false), null, 1);
        stepSprings(springs, target, 1 / 60, springTempo(state, at));
      }
      expect(ambientActive(5_000, false)).toBe(false);
      expect(springsAtRest(springs, target)).toBe(true);
    }
  });

  it("listens across: its look rests on one place, then glances to the next", () => {
    // Held: the same place a moment apart, early in a rest.
    expect(listeningLook(100)).toBe(listeningLook(600));
    // Across: places to both sides over a cycle.
    const places = [100, 1_200, 2_300, 3_400].map(listeningLook);
    expect(Math.min(...places)).toBeLessThan(0);
    expect(Math.max(...places)).toBeGreaterThan(0);
    // The same in either reading direction: it looks at voices, not at a line.
    expect(ambientOffset("listening", 1_200, -1).gazeX).toBe(listeningLook(1_200));
  });

  it("scans in the page's reading direction", () => {
    const early = 300;
    const late = 1_200;
    const ltr = ambientOffset("working", late, 1).gazeX - ambientOffset("working", early, 1).gazeX;
    const rtl =
      ambientOffset("working", late, -1).gazeX - ambientOffset("working", early, -1).gazeX;
    expect(ltr).toBeGreaterThan(0);
    expect(rtl).toBeLessThan(0);
  });

  it("is very small", () => {
    for (let at = 0; at < 10_000; at += 97) {
      for (const state of ["idle", "sleeping", "thinking"] as const) {
        const offset = ambientOffset(state, at, 1);
        expect(Math.abs(offset.squash)).toBeLessThan(0.02);
        expect(Math.abs(offset.lift)).toBeLessThan(2);
        expect(Math.abs(offset.tilt)).toBeLessThan(2);
      }
    }
  });
});

describe("waiting and listening", () => {
  it("waits bored: the look goes aside, across and up, the lids heavier as it rises", () => {
    const aside = ambientOffset("waiting", 500, 1);
    const across = ambientOffset("waiting", 1_550, 1);
    const up = ambientOffset("waiting", 2_600, 1);
    expect(aside.gazeX).toBeLessThan(-0.5);
    expect(across.gazeX).toBeGreaterThan(0.4);
    expect(up.gazeY).toBeLessThan(-0.7);
    expect(up.lidLeft).toBeGreaterThan(aside.lidLeft);
    expect(STATES.waiting.pose.lidLeft).toBeGreaterThan(STATES.idle.pose.lidLeft);
  });

  it("listens closely: on one voice the eyes narrow and soften again", () => {
    const before = ambientOffset("listening", 2_210, 1);
    const focused = ambientOffset("listening", 2_200 + 430, 1);
    const after = ambientOffset("listening", 2_200 + 855, 1);
    expect(focused.lidLeft).toBeGreaterThan(0.25);
    expect(before.lidLeft).toBeLessThan(0.05);
    expect(after.lidLeft).toBeLessThan(0.05);
    expect(ambientOffset("listening", 500, 1).lidLeft).toBe(0);
  });
});

describe("listening and failed with the pointer", () => {
  it("listens toward the pointer, with interest", () => {
    const right = targetPose("listening", 0, 0, { x: 1, y: 0 }, 1);
    const left = targetPose("listening", 0, 0, { x: -1, y: 0 }, 1);
    expect(right.gazeX).toBeGreaterThan(0.3);
    expect(left.gazeX).toBeLessThan(-0.3);
  });

  it("looks innocently away from the pointer, up and to the other side", () => {
    const fromRight = targetPose("failed", 0, 0, { x: 1, y: 0.2 }, 1);
    const fromLeft = targetPose("failed", 0, 0, { x: -1, y: 0.2 }, 1);
    expect(fromRight.gazeX).toBeLessThan(fromLeft.gazeX);
    expect(fromRight.gazeY).toBeLessThan(0);
  });

  it("looks up and away, across, peeks back once, and away again", () => {
    const away = ambientOffset("failed", 500, 1);
    const across = ambientOffset("failed", 1_500, 1);
    const peek = ambientOffset("failed", 2_200, 1);
    expect(away.gazeX).toBe(0);
    expect(across.gazeX).toBeLessThan(-0.9);
    expect(peek.gazeY).toBeGreaterThan(0.6);
  });
});

describe("the arrival gestures", () => {
  it("hop once and leave nothing behind", () => {
    expect(entranceOffset("completed", 190).lift).toBeGreaterThan(20);
    expect(entranceOffset("completed", 450)).toEqual(entranceOffset("idle", 0));
    expect(entranceOffset("failed", 210).lift).toBeLessThan(0);
    expect(entranceOffset("failed", 420).lift).toBe(0);
  });
});

describe("blinks", () => {
  it("are the same for the same seed, spaced 2.6 s or more, inside the window", () => {
    const times = blinkTimes(3, AMBIENT_BRIEF_MS - BLINK_MS);
    expect(times).toEqual(blinkTimes(3, AMBIENT_BRIEF_MS - BLINK_MS));
    expect(times.length).toBeGreaterThan(0);
    for (let index = 1; index < times.length; index += 1)
      expect(times[index]! - times[index - 1]!).toBeGreaterThanOrEqual(2_600);
    for (const at of times) expect(at + BLINK_MS).toBeLessThanOrEqual(AMBIENT_BRIEF_MS);
  });

  it("close, hold and open again", () => {
    expect(blinkClosure(100, 90)).toBe(0);
    expect(blinkClosure(100, 135)).toBeCloseTo(0.5);
    expect(blinkClosure(100, 185)).toBe(1);
    expect(blinkClosure(100, 100 + BLINK_MS)).toBe(0);
  });
});

describe("the pointer's pull", () => {
  it("is bounded, proportional near and never past the edge far away", () => {
    expect(gazeToward(0, 0, 400)).toEqual({ x: 0, y: 0 });
    expect(gazeToward(40, 0, 400).x).toBeCloseTo(0.0995, 3);
    const far = gazeToward(100_000, -100_000, 400);
    expect(far.x).toBeLessThan(1);
    expect(far.y).toBeGreaterThan(-1);
  });

  it("steers a state's look by its attention, and not at all where it has none", () => {
    const pointer = { x: 1, y: 0 };
    expect(targetPose("thinking", 0, 0, pointer, 1).gazeX).toBe(STATES.thinking.pose.gazeX);
    const idle = targetPose("idle", 0, 0, pointer, 1).gazeX;
    expect(idle).toBeCloseTo(
      STATES.idle.pose.gazeX + (1 - STATES.idle.pose.gazeX) * STATES.idle.attention,
    );
  });
});
