import { describe, expect, it } from "vitest";
import { validateNewSetSearch, validateReviewSearch } from "./search";

const ITEM = "5b3c2d1e-0f9a-4b8c-9d7e-6f5a4b3c2d1e";

describe("the address a set is made from", () => {
  it("holds a section's pages and title", () => {
    expect(
      validateNewSetSearch({
        from: "library_item",
        id: ITEM,
        kind: "quiz",
        page_from: 3,
        page_to: "9",
        title: " Transport ",
      }),
    ).toEqual({
      from: "library_item",
      id: ITEM,
      kind: "quiz",
      page_from: 3,
      page_to: 9,
      title: "Transport",
    });
  });

  it("has no title when none was given, and keeps one that is a number", () => {
    expect(validateNewSetSearch({ from: "library_item", id: ITEM })).toEqual({
      from: "library_item",
      id: ITEM,
    });
    expect(validateNewSetSearch({ title: 2024 })).toEqual({ title: "2024" });
    expect(validateNewSetSearch({ title: "  " })).toEqual({});
  });

  it("drops pages that are half given, backwards, or not a file's", () => {
    const source = { from: "library_item", id: ITEM };
    expect(validateNewSetSearch({ ...source, page_from: 3 })).toEqual(source);
    expect(validateNewSetSearch({ ...source, page_from: 9, page_to: 3 })).toEqual(source);
    expect(validateNewSetSearch({ page_from: 3, page_to: 9 })).toEqual({});
  });
});

describe("the address of a review", () => {
  it("goes over the misses of every set, or of one course", () => {
    expect(validateReviewSearch({ missed: true })).toEqual({ missed: true });
    expect(validateReviewSearch({ missed: "true", course: ITEM })).toEqual({
      missed: true,
      course: ITEM,
    });
    expect(validateReviewSearch({ missed: "no" })).toEqual({});
  });
});
