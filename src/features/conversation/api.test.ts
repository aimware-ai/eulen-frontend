import { describe, expect, it } from "vitest";
import { z } from "../../lib/api/zod";
import { threadPageSchema } from "./api";

describe("a page of threads", () => {
  it("takes the server's cursor as an opaque token, whatever it holds, and null at the end", () => {
    // eulen-backend #152: base64url of an instant and an id. Before it: a bare instant. Both pass through.
    for (const cursor of [
      "MjAyNi0xMi0wNVQxNzowMDowMCswMDowMHwwYjhmN2QxZS00YjFhLTRjMzktOWE1MS02ZDFmNmY2ZjBhMDE",
      "2026-12-05T17:00:00.123456+00:00",
      null,
    ]) {
      expect(threadPageSchema.parse({ threads: [], next_cursor: cursor }).next_cursor).toBe(cursor);
    }
    expect(() => threadPageSchema.parse({ threads: [], next_cursor: "" })).toThrow(z.ZodError);
  });
});
