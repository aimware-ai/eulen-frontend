import { describe, expect, it } from "vitest";
import { withQuotation } from "./ask";

describe("a passage handed to the composer", () => {
  it("is quoted under where it came from, after the words already there", () => {
    expect(withQuotation("", "From Lecture.pdf, p. 3:", "Energy is conserved.")).toBe(
      "From Lecture.pdf, p. 3:\n> Energy is conserved.\n\n",
    );
    expect(withQuotation("Explain this  \n", "From A, p. 1:", "one\ntwo")).toBe(
      "Explain this\n\nFrom A, p. 1:\n> one\n> two\n\n",
    );
  });
});
