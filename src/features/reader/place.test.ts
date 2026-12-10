import { describe, expect, it } from "vitest";
import { laterPlace } from "./place";

describe("the student's place across devices", () => {
  it("is the later of the server's and this device's: last read wins", () => {
    const server = { page: 12, at: 2_000 };
    const device = { page: 30, at: 1_000 };
    expect(laterPlace(server, device)).toBe(server);
    expect(laterPlace({ page: 4, at: 500 }, device)).toBe(device);
  });

  it("is whichever exists, or none", () => {
    const device = { page: 3, at: 1 };
    expect(laterPlace(null, device)).toBe(device);
    expect(laterPlace(device, null)).toBe(device);
    expect(laterPlace(null, null)).toBeNull();
  });
});
