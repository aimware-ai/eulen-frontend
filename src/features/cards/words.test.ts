import { describe, expect, it } from "vitest";
import { scopeWords, type T } from "./words";

const t: T = (id) => id;

/** What a past session covered, named only when this app knows the scope. */
describe("an attempt's scope", () => {
  it("names each scope the backend defines", () => {
    expect(scopeWords(t, "set")).toBe("cards.scope.set");
    expect(scopeWords(t, "retake")).toBe("cards.scope.retake");
    expect(scopeWords(t, "cards")).toBe("cards.scope.cards");
  });

  it("leaves a scope it cannot name unsaid, rather than calling it the whole set", () => {
    expect(scopeWords(t, "unknown")).toBeNull();
  });
});
