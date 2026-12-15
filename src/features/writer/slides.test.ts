import { describe, expect, it } from "vitest";
import { compareUnits, compose } from "./diff";
import {
  blankSlide,
  changedSlide,
  emptySlides,
  insertSlide,
  moveSlide,
  notesValue,
  removeSlide,
  restoreSlide,
  type Slide,
  SLIDES_KIND,
  SLIDES_LIMITS,
  slideKey,
  slidesProblem,
  type SlidesContent,
  updateSlide,
} from "./slides";

const deck = (...titles: string[]): SlidesContent => ({
  slides: titles.map((title) => ({ title, bullets: [] })),
});

/** A deck whose second slide is `slide`. */
const at = (slide: Partial<Slide>): SlidesContent => ({
  slides: [blankSlide(), { ...blankSlide(), ...slide }],
});

const titles = (content: SlidesContent) => content.slides.map((slide) => slide.title);

describe("a deck's content", () => {
  it("reads what the backend stores, with no points as none, and refuses a deck of no slides", () => {
    expect(SLIDES_KIND.parse({ slides: [{ title: "One" }] })).toEqual({
      slides: [{ title: "One", bullets: [] }],
    });
    expect(SLIDES_KIND.parse({ slides: [] })).toBeNull();
    expect(SLIDES_KIND.parse({ blocks: [] })).toBeNull();
  });

  it("finds nothing to refuse at each bound, and names the slide one past it", () => {
    expect(
      slidesProblem({ slides: Array.from({ length: SLIDES_LIMITS.slides }, blankSlide) }),
    ).toBe(null);
    expect(
      slidesProblem({ slides: Array.from({ length: SLIDES_LIMITS.slides + 1 }, blankSlide) }),
    ).toEqual({ kind: "tooManySlides", count: 301 });

    expect(slidesProblem(at({ title: "a".repeat(200) }))).toBeNull();
    expect(slidesProblem(at({ title: "a".repeat(201) }))).toEqual({
      kind: "slideTitleTooLong",
      position: 2,
    });
    // Characters are counted as the backend counts them: one for each code point.
    expect(slidesProblem(at({ title: "😀".repeat(200) }))).toBeNull();

    expect(slidesProblem(at({ bullets: Array.from({ length: 50 }, () => "x") }))).toBeNull();
    expect(slidesProblem(at({ bullets: Array.from({ length: 51 }, () => "x") }))).toEqual({
      kind: "tooManyBullets",
      position: 2,
    });

    expect(slidesProblem(at({ notes: "n".repeat(5_000) }))).toBeNull();
    expect(slidesProblem(at({ notes: null }))).toBeNull();
    expect(slidesProblem(at({ notes: "n".repeat(5_001) }))).toEqual({
      kind: "notesTooLong",
      position: 2,
    });
  });

  it("is the same slide with no notes or diagram whether they are absent or null, in any key order", () => {
    const plain: Slide = { title: "T", bullets: ["a"] };
    expect(slideKey({ ...plain, notes: null, diagram: null })).toBe(slideKey(plain));
    expect(slideKey({ bullets: ["a"], title: "T" })).toBe(slideKey(plain));
    expect(slideKey({ ...plain, notes: "" })).not.toBe(slideKey(plain));
    const diagram = { type: "diagram" as const, format: "mermaid", spec: "graph TD; A-->B" };
    expect(slideKey({ ...plain, diagram })).toBe(
      slideKey({ diagram: { spec: diagram.spec, format: "mermaid", type: "diagram" }, ...plain }),
    );
    expect(SLIDES_KIND.same({ slides: [plain] }, { slides: [{ ...plain, notes: null }] })).toBe(
      true,
    );
    expect(SLIDES_KIND.same(deck("A"), deck("A", "B"))).toBe(false);
  });
});

describe("editing a deck", () => {
  it("starts with one blank slide", () => {
    expect(emptySlides()).toEqual({ slides: [{ title: "", bullets: [] }] });
  });

  it("changes, adds after, moves and removes slides, never leaving none", () => {
    const start = deck("A", "B", "C");
    expect(titles(updateSlide(start, 1, (slide) => ({ ...slide, title: "B2" })))).toEqual([
      "A",
      "B2",
      "C",
    ]);
    expect(titles(insertSlide(start, 0))).toEqual(["A", "", "B", "C"]);
    expect(titles(insertSlide(start, 2))).toEqual(["A", "B", "C", ""]);
    expect(titles(moveSlide(start, 0, 1))).toEqual(["B", "A", "C"]);
    expect(titles(moveSlide(start, 2, -1))).toEqual(["A", "C", "B"]);
    // At either end a move changes nothing, and says so by being the same deck.
    expect(moveSlide(start, 0, -1)).toBe(start);
    expect(moveSlide(start, 2, 1)).toBe(start);
    expect(titles(removeSlide(start, 1))).toEqual(["A", "C"]);
    const one = deck("Only");
    expect(removeSlide(one, 0)).toBe(one);
  });

  it("puts a deleted slide back where it was, or at the end of a shorter deck", () => {
    const removed: Slide = { title: "B", bullets: ["kept"] };
    expect(restoreSlide(deck("A", "C"), 1, removed).slides).toEqual([
      { title: "A", bullets: [] },
      removed,
      { title: "C", bullets: [] },
    ]);
    expect(titles(restoreSlide(deck("A"), 5, removed))).toEqual(["A", "B"]);
  });

  it("finds the slide an undo changed", () => {
    expect(changedSlide(deck("A", "B"), deck("A", "B"))).toBeNull();
    expect(changedSlide(deck("A", "B", "C"), deck("A", "X", "C"))).toBe(1);
    expect(changedSlide(deck("A", "B"), deck("A", "B", ""))).toBe(2);
    expect(changedSlide(deck("A", "B", "C"), deck("A", "B"))).toBe(1);
  });

  it("stores empty notes as none", () => {
    expect(notesValue("")).toBeNull();
    expect(notesValue("Say this")).toBe("Say this");
  });
});

describe("comparing two decks", () => {
  const before = deck("Intro", "Method", "End");
  const after: SlidesContent = {
    slides: [
      { title: "Intro", bullets: [] },
      { title: "Method, revised", bullets: ["New point"] },
      { title: "End", bullets: [] },
      { title: "Questions", bullets: [] },
    ],
  };

  it("finds each run of slides changed, slide by slide", () => {
    const stretches = compareUnits(
      SLIDES_KIND.units(before),
      SLIDES_KIND.units(after),
      SLIDES_KIND.key,
    );
    expect(stretches.map((stretch) => stretch.kind)).toEqual(["same", "change", "same", "change"]);
    const changes = stretches.flatMap((stretch) =>
      stretch.kind === "change" ? [stretch.hunk] : [],
    );
    expect(changes.map((hunk) => [hunk.removed.length, hunk.added.length])).toEqual([
      [1, 1],
      [0, 1],
    ]);
  });

  it("composes a partial acceptance of only the saved slides and the suggestion's", () => {
    const stretches = compareUnits(
      SLIDES_KIND.units(before),
      SLIDES_KIND.units(after),
      SLIDES_KIND.key,
    );
    const keptRewrite = SLIDES_KIND.fromUnits(compose(stretches, new Set([0])));
    expect(titles(keptRewrite)).toEqual(["Intro", "Method, revised", "End"]);
    const keptAddition = SLIDES_KIND.fromUnits(compose(stretches, new Set([1])));
    expect(titles(keptAddition)).toEqual(["Intro", "Method", "End", "Questions"]);
    expect(SLIDES_KIND.same(SLIDES_KIND.fromUnits(compose(stretches, new Set())), before)).toBe(
      true,
    );
    expect(
      SLIDES_KIND.same(SLIDES_KIND.fromUnits(compose(stretches, new Set([0, 1]))), after),
    ).toBe(true);
  });
});
