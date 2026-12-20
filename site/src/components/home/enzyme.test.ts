import { describe, expect, it } from "vitest";
import { ENZYME_PATHS } from "./enzyme";

describe("the enzyme", () => {
  it("is inked in eight strokes: its body, the product, four folds and two of motion", () => {
    expect(ENZYME_PATHS).toHaveLength(8);
    for (const path of ENZYME_PATHS) expect(path).toMatch(/^M.+Z$/);
  });
});
