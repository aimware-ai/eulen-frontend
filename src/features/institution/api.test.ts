import { describe, expect, it } from "vitest";
import { studentsFileName } from "./api";

describe("studentsFileName", () => {
  it("names the file by this device's calendar date, padded", () => {
    expect(studentsFileName(new Date(2026, 0, 5, 23, 59))).toBe("eulen-students-2026-01-05.csv");
    expect(studentsFileName(new Date(2026, 11, 12, 0, 0))).toBe("eulen-students-2026-12-12.csv");
  });
});
