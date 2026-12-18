import { describe, expect, it } from "vitest";
import type { EditorValue } from "../content";
import { blockWords, countWords, outlineOf, sectionOf, wordsIn } from "./text";

const VALUE: EditorValue = [
  { type: "h1", children: [{ text: "البناء الضوئي" }] },
  {
    type: "p",
    children: [
      { text: "Plants turn light into " },
      { type: "a", url: "https://example.org", children: [{ text: "chemical energy" }] },
      { text: "." },
    ],
  },
  { type: "h2", children: [{ text: "  Inputs " }] },
  {
    type: "ul",
    children: [
      { type: "li", children: [{ text: "الماء" }] },
      { type: "li", children: [{ text: "Carbon dioxide" }] },
    ],
  },
  { type: "h3", children: [{ text: "" }] },
  { type: "diagram", format: "mermaid", spec: "graph TD; A-->B", children: [{ text: "" }] },
];

describe("the outline", () => {
  it("lists the headings in order, with their level, their place and their words", () => {
    expect(outlineOf(VALUE)).toEqual([
      { index: 0, level: 1, text: "البناء الضوئي" },
      { index: 2, level: 2, text: "Inputs" },
      { index: 4, level: 3, text: "" },
    ]);
  });

  it("has no entries for a document without headings", () => {
    expect(outlineOf([{ type: "p", children: [{ text: "Only a paragraph." }] }])).toEqual([]);
  });

  it("finds the section a block is in: the last heading at or before it", () => {
    const entries = outlineOf(VALUE);
    expect(sectionOf(entries, 0)).toBe(0);
    expect(sectionOf(entries, 1)).toBe(0);
    expect(sectionOf(entries, 3)).toBe(2);
    expect(sectionOf(entries, 5)).toBe(4);
    expect(sectionOf(entries, null)).toBeNull();
  });

  it("finds no section before the first heading", () => {
    const entries = outlineOf([
      { type: "p", children: [{ text: "Before." }] },
      { type: "h1", children: [{ text: "After" }] },
    ]);
    expect(sectionOf(entries, 0)).toBeNull();
  });
});

describe("the word count", () => {
  it("counts English, Arabic and a sentence that mixes them", () => {
    expect(countWords("Light is absorbed.", "en")).toBe(3);
    expect(countWords("تحوّل النباتات الضوء إلى طاقة", "ar")).toBe(5);
    expect(countWords("الضوء (chemical energy) في", "ar")).toBe(4);
  });

  it("counts nothing in an empty text or in punctuation alone", () => {
    expect(countWords("", "en")).toBe(0);
    expect(countWords(" … — . ", "en")).toBe(0);
  });

  it("reads a list's items as separate lines and a linked run as its words", () => {
    expect(blockWords(VALUE[3] ?? VALUE[0]!)).toBe("الماء\nCarbon dioxide");
    expect(blockWords(VALUE[1] ?? VALUE[0]!)).toBe("Plants turn light into chemical energy.");
  });

  it("counts every block's words, and none for a diagram", () => {
    // 2 + 6 + 1 + 3 + 0 + 0
    expect(wordsIn(VALUE, "en")).toBe(12);
  });

  it("does not join the last word of one block to the first of the next", () => {
    expect(
      wordsIn(
        [
          { type: "p", children: [{ text: "one" }] },
          { type: "p", children: [{ text: "two" }] },
        ],
        "en",
      ),
    ).toBe(2);
  });
});
