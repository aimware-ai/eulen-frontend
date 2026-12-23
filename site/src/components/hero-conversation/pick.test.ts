import { describe, expect, it } from "vitest";
import { pickConversation, VISIT_KEY, type VisitStore } from "./pick";

function memory(
  initial: Record<string, string> = {},
): VisitStore & { values: Map<string, string> } {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

describe("pickConversation", () => {
  it("chooses at random on the visit's first page and keeps the choice", () => {
    const store = memory();
    expect(pickConversation(7, store, () => 0.5)).toBe(3);
    expect(store.values.get(VISIT_KEY)).toBe("3");
  });

  it("shows the same conversation for the rest of the visit, whatever chance says", () => {
    const store = memory({ [VISIT_KEY]: "5" });
    expect(pickConversation(7, store, () => 0)).toBe(5);
    expect(pickConversation(7, store, () => 0.99)).toBe(5);
  });

  it("chooses again when what was kept is not a conversation of this pool", () => {
    for (const kept of ["9", "-1", "2.5", "abc", ""]) {
      const store = memory({ [VISIT_KEY]: kept });
      expect(pickConversation(7, store, () => 0)).toBe(0);
      expect(store.values.get(VISIT_KEY)).toBe("0");
    }
  });

  it("reaches every conversation and never one past the last", () => {
    expect(pickConversation(7, memory(), () => 0)).toBe(0);
    expect(pickConversation(7, memory(), () => 0.999_999)).toBe(6);
    expect(pickConversation(7, memory(), () => 1)).toBe(6);
  });

  it("still chooses one where storage is refused", () => {
    const refusing: VisitStore = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(pickConversation(7, refusing, () => 0.3)).toBe(2);
    expect(pickConversation(7, null, () => 0.3)).toBe(2);
  });

  it("refuses an empty pool", () => {
    expect(() => pickConversation(0, memory())).toThrow(RangeError);
  });
});
