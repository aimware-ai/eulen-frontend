import { describe, expect, it } from "vitest";
import { blockKey, type Block } from "./content";
import { compareUnits, compose, hunks, wordChanges } from "./diff";

const compare = (before: readonly Block[], after: readonly Block[]) =>
  compareUnits(before, after, blockKey);

const p = (text: string): Block => ({ type: "paragraph", runs: [{ text }] });
const h = (text: string): Block => ({ type: "heading", level: 2, text });

describe("comparing two versions", () => {
  const before = [h("Intro"), p("One."), p("Two."), p("Three.")];
  const after = [h("Intro"), p("One, rewritten."), p("Two."), p("Three."), p("Four.")];

  it("finds each change as blocks removed and blocks added in their place", () => {
    expect(hunks(compare(before, after))).toEqual([
      { at: 1, removed: [p("One.")], added: [p("One, rewritten.")] },
      { at: 4, removed: [], added: [p("Four.")] },
    ]);
  });

  it("gives the later version when every change is taken, the earlier when none is", () => {
    const stretches = compare(before, after);
    expect(compose(stretches, new Set([0, 1]))).toEqual(after);
    expect(compose(stretches, new Set())).toEqual(before);
  });

  it("takes some changes and leaves others", () => {
    expect(compose(compare(before, after), new Set([1]))).toEqual([...before, p("Four.")]);
  });

  it("finds no change between identical versions", () => {
    expect(hunks(compare(before, before))).toEqual([]);
  });
});

describe("the words that changed inside a block", () => {
  it("marks words removed and added, in English and in Arabic", () => {
    const english = wordChanges(p("The cell divides quickly."), p("The cell divides slowly."));
    expect(english?.filter((piece) => piece.kind !== "same")).toEqual([
      { text: "quickly", kind: "removed" },
      { text: "slowly", kind: "added" },
    ]);
    const arabic = wordChanges(p("تنقسم الخلية بسرعة"), p("تنقسم الخلية ببطء"));
    expect(arabic?.filter((piece) => piece.kind !== "same")).toEqual([
      { text: "بسرعة", kind: "removed" },
      { text: "ببطء", kind: "added" },
    ]);
  });

  it("does not compare words across different kinds of block, or with nothing in common", () => {
    expect(wordChanges(h("Title"), p("Title"))).toBeNull();
    expect(wordChanges(p("alpha beta"), p("gamma delta"))).toBeNull();
  });
});
