import { describe, expect, it } from "vitest";
import { fold, locateQuote } from "./locate";

describe("finding a cited sentence in a page's text", () => {
  it("finds it where PDF.js left out the spaces between words", () => {
    const page =
      "Aheatengine takes heat.Theefficiencyofa Carnot engine depends only ontemperatures.";
    const match = locateQuote(
      page,
      "The efficiency of a Carnot engine depends only on temperatures.",
    );
    expect(match).not.toBeNull();
    expect(page.slice(match?.start, match?.end)).toBe(
      "Theefficiencyofa Carnot engine depends only ontemperatures.",
    );
    expect(match?.whole).toBe(true);
  });

  it("reads ligatures, curly quotes, dashes and a word split at a line's end as the backend wrote them", () => {
    const page = "The “ﬁrst” law — energy is con-\nserved.";
    const match = locateQuote(page, '"first" law - energy is conserved.');
    expect(match).toEqual({ start: page.indexOf("“"), end: page.length, whole: true });
  });

  it("ignores case, the tatweel and Arabic text's direction marks", () => {
    const page = "‏تعتمد كفاءة المحـــرك على درجتي الحرارة";
    const match = locateQuote(page, "كفاءة المحرك على درجتي");
    expect(match).not.toBeNull();
    expect(page.slice(match?.start, match?.end)).toBe("كفاءة المحـــرك على درجتي");
  });

  it("places a quote that runs past the page by its opening, once, and only when it is unique", () => {
    const opening =
      "Entropy measures how many arrangements of a system's parts give the same state";
    const page = `Intro. ${opening} and then the page ends`;
    const match = locateQuote(page, `${opening} and continues on the next page with more words.`);
    expect(match?.whole).toBe(false);
    expect(match?.start).toBe(page.indexOf("Entropy"));

    const twice = `${opening}. ${opening}.`;
    expect(locateQuote(twice, `${opening} and continues elsewhere entirely.`)).toBeNull();
  });

  it("claims nothing for a short quote that is not on the page, or for empty text", () => {
    expect(locateQuote("Nothing like it here.", "A different sentence.")).toBeNull();
    expect(locateQuote("", "Anything")).toBeNull();
    expect(locateQuote("Some text", "   ")).toBeNull();
  });

  it("maps every folded character back to its source", () => {
    const { folded, origin } = fold("A ﬁ B");
    expect(folded).toBe("afib");
    expect(origin).toEqual([0, 2, 2, 4]);
  });
});
