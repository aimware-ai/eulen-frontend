import { describe, expect, it } from "vitest";
import { drawingOf } from "./drawing";
import { CHARACTER_STATES, STATES } from "./states";

describe("a pose's drawing", () => {
  it("is the same for the same pose, and only transforms and opacities", () => {
    for (const state of CHARACTER_STATES) {
      const drawing = drawingOf(STATES[state].pose);
      expect(drawing).toEqual(drawingOf(STATES[state].pose));
      for (const transform of [drawing.figure, drawing.face, drawing.sheen, ...drawing.pupils])
        expect(transform).toMatch(/^(translate|rotate|scale)/);
    }
  });

  it("draws the closed eye's line only once the lids meet, resting or content", () => {
    expect(drawingOf(STATES.idle.pose).closedOpacity).toEqual([0, 0]);
    expect(drawingOf(STATES.idle.pose).contentOpacity).toEqual([0, 0]);
    expect(drawingOf(STATES.sleeping.pose).closedOpacity).toEqual([1, 1]);
    expect(drawingOf(STATES.sleeping.pose).contentOpacity).toEqual([0, 0]);
    expect(drawingOf(STATES.completed.pose).closedOpacity).toEqual([0, 0]);
    expect(drawingOf(STATES.completed.pose).contentOpacity).toEqual([1, 1]);
  });

  it("lifts the shadow away as the figure rises", () => {
    const grounded = drawingOf(STATES.idle.pose);
    const raised = drawingOf({ ...STATES.idle.pose, lift: 26 });
    expect(raised.shadowOpacity).toBeLessThan(grounded.shadowOpacity);
  });
});
