import { describe, expect, it } from "vitest";
import { validateReaderSearch } from "./search";

describe("the reader's address", () => {
  it("keeps a page and a citation", () => {
    expect(
      validateReaderSearch({ page: "12", citation: "0b8f7d1e-4b1a-4c39-9a51-000000000001" }),
    ).toEqual({ page: 12, citation: "0b8f7d1e-4b1a-4c39-9a51-000000000001" });
  });

  it("drops what is not one, and anything else", () => {
    expect(validateReaderSearch({ page: "0", citation: "x", other: "y" })).toEqual({});
    expect(validateReaderSearch({ page: "2.5" })).toEqual({});
    expect(validateReaderSearch({ page: "100001" })).toEqual({});
  });
});
