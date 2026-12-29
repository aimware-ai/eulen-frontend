import { describe, expect, it } from "vitest";
import { MARK, marksPath, planHall } from "./hall";

describe("planHall", () => {
  it("has a place for every seat, each clear of the others", () => {
    for (const seats of [1, 3, 36, 250]) {
      const { places, each } = planHall(seats, 400);
      expect(each).toBe(1);
      expect(places).toHaveLength(seats);
      places.forEach((a, index) => {
        for (const b of places.slice(index + 1))
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(MARK * 2);
      });
    }
  });

  it("lets a mark stand for several seats once there are too many to tell apart", () => {
    const { places, each } = planHall(10_000, 400);
    expect(each).toBe(25);
    expect(places).toHaveLength(400);
    // A part of a mark is still a mark: no seat goes undrawn.
    expect(planHall(401, 400)).toMatchObject({ each: 2 });
    expect(planHall(401, 400).places).toHaveLength(201);
  });

  it("keeps every place inside the hall it measures, and an empty one is empty", () => {
    const { places, width, height, front } = planHall(120, 400);
    for (const { x, y } of places) {
      expect(Math.abs(x) + MARK).toBeLessThanOrEqual(width / 2);
      expect(-y + MARK).toBeLessThanOrEqual(height);
      // Nobody sits where Eulen stands: each mark stays clear of the square kept for it.
      const beside = Math.max(0, Math.abs(x) - front / 2);
      const above = Math.max(0, -y - front);
      expect(Math.hypot(beside, above)).toBeGreaterThan(MARK - 1e-9);
    }
    expect(marksPath(planHall(0, 400).places, MARK)).toBe("");
  });
});
