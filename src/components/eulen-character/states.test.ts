import { describe, expect, it } from "vitest";
import { entranceActive, HOP_MS, SETTLE_MS } from "./motion";
import { CHARACTER_STATES, isCharacterState, POSE_KEYS, STATES } from "./states";

describe("the character's states", () => {
  it("defines every state once, with a complete pose inside the drawing's ranges", () => {
    expect(Object.keys(STATES).toSorted()).toEqual([...CHARACTER_STATES].toSorted());
    for (const state of CHARACTER_STATES) {
      const { pose, attention, tempo } = STATES[state];
      expect(Object.keys(pose).toSorted()).toEqual([...POSE_KEYS].toSorted());
      expect(Math.abs(pose.gazeX)).toBeLessThanOrEqual(1);
      expect(Math.abs(pose.gazeY)).toBeLessThanOrEqual(1);
      for (const lid of [pose.lidLeft, pose.lidRight, pose.smile]) {
        expect(lid).toBeGreaterThanOrEqual(0);
        expect(lid).toBeLessThanOrEqual(1);
      }
      expect(attention).toBeGreaterThanOrEqual(0);
      expect(attention).toBeLessThanOrEqual(1);
      expect(tempo).toBeGreaterThan(0);
    }
  });

  it("lets the pointer steer only a state that is looking out or listening, never one at work or asleep", () => {
    for (const state of ["thinking", "working", "sleeping", "completed"] as const) {
      expect(STATES[state].attention).toBe(0);
    }
    for (const state of ["idle", "waiting", "listening", "failed"] as const) {
      expect(STATES[state].attention).toBeGreaterThan(0);
    }
  });

  it("closes the eyes only to sleep or to rest content, and keeps them open otherwise", () => {
    expect(STATES.sleeping.pose).toMatchObject({ lidLeft: 1, lidRight: 1, smile: 0 });
    expect(STATES.completed.pose).toMatchObject({ lidLeft: 1, lidRight: 1, smile: 1 });
    for (const state of [
      "idle",
      "waiting",
      "thinking",
      "working",
      "listening",
      "failed",
    ] as const) {
      expect(STATES[state].pose.lidLeft).toBeLessThan(0.5);
      expect(STATES[state].pose.lidRight).toBeLessThan(0.5);
    }
  });

  it("keeps every arrival gesture inside the 450 ms outcome budget", () => {
    expect(HOP_MS).toBeLessThanOrEqual(450);
    expect(SETTLE_MS).toBeLessThanOrEqual(450);
    for (const state of CHARACTER_STATES) expect(entranceActive(state, 450)).toBe(false);
  });

  it("recognises its own names only", () => {
    expect(isCharacterState("thinking")).toBe(true);
    expect(isCharacterState("sad")).toBe(false);
    expect(isCharacterState(undefined)).toBe(false);
  });
});
