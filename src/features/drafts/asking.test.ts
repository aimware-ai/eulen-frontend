import { describe, expect, it } from "vitest";
import { withWords } from "./asking";

describe("words put into the draft from elsewhere", () => {
  it("follow what the student already wrote, a blank line apart", () => {
    expect(withWords("", "Explain “Mitosis”.")).toBe("Explain “Mitosis”.");
    expect(withWords("My question  \n", "Explain “Mitosis”.")).toBe(
      "My question\n\nExplain “Mitosis”.",
    );
  });
});
