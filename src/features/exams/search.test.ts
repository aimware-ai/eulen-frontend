import { describe, expect, it } from "vitest";
import { validateReviewSearch } from "../cards/search";
import { validateNewTaskSearch } from "../tasks/search";

const COURSE = "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e70";
const EXAM = "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e90";

describe("an exam in an address", () => {
  it("is reviewed for with its course, and dropped without one", () => {
    expect(validateReviewSearch({ course: COURSE, exam: EXAM })).toEqual({
      course: COURSE,
      exam: EXAM,
    });
    expect(validateReviewSearch({ exam: EXAM })).toEqual({});
    expect(validateReviewSearch({ course: COURSE, exam: "x" })).toEqual({ course: COURSE });
  });

  it("starts a preparation at its day and time, each only where it is one", () => {
    const base = { type: "deadline_prep", course: COURSE };
    expect(validateNewTaskSearch({ course: COURSE, date: "2027-01-14", time: "09:00" })).toEqual({
      ...base,
      date: "2027-01-14",
      time: "09:00",
    });
    expect(validateNewTaskSearch({ course: COURSE, date: "soon", time: "09:00" })).toEqual(base);
    expect(validateNewTaskSearch({ course: COURSE, date: "2027-01-14", time: "25:00" })).toEqual({
      ...base,
      date: "2027-01-14",
    });
  });
});
