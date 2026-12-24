import { describe, expect, it } from "vitest";
import { ApiError } from "./errors";
import { readFailure } from "./readFailure";

const failed = (code: string | null, status: number) =>
  new ApiError("refused", { kind: "http", status, code, retryable: false });

describe("why a read has nothing to show", () => {
  it("is its error when nothing was ever read", () => {
    const error = failed("internal", 500);
    expect(readFailure({ data: undefined, error })).toBe(error);
    expect(readFailure({ data: undefined, error: null })).toBeNull();
  });

  it("is nothing while a failed refresh leaves what was read before", () => {
    expect(readFailure({ data: [], error: failed("internal", 500) })).toBeNull();
    expect(readFailure({ data: [], error: new Error("offline") })).toBeNull();
  });

  it("is the backend's answer that the thing is gone, whatever was read before", () => {
    const gone = failed("not_found", 404);
    expect(readFailure({ data: [], error: gone })).toBe(gone);
  });
});
