import type { Root } from "hast";
import { describe, expect, it } from "vitest";
import type { Citation } from "../conversation";
import { markCitations, rehypeCitations } from "./citations";

function citation(id: string, title = "Cell Biology"): Citation {
  return {
    id,
    quote: "the cell divides",
    document_title: title,
    page: 14,
    bbox: null,
    char_start: 0,
    char_end: 16,
    source_retracted: false,
  };
}

const A = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01";
const B = "1c9e8e2f-5c2b-4d4a-8b62-7e2a7a7a1b12";

describe("markCitations", () => {
  it("replaces each resolved marker with a sentinel and keeps its words as its label", () => {
    const content = 'He wrote "the cell divides" [2, p. 14], and "it grows" [2]–[3].';
    const first = content.indexOf("[2, p. 14]");
    const run = content.indexOf("[2]–[3]");
    const marked = markCitations(
      content,
      [
        { start: first, end: first + "[2, p. 14]".length, citation_ids: [A] },
        { start: run, end: run + "[2]–[3]".length, citation_ids: [A, B] },
      ],
      [citation(A), citation(B, "Genetics")],
    );
    expect(marked.text).toBe(
      'He wrote "the cell divides" \uE0000\uE001, and "it grows" \uE0001\uE001.',
    );
    expect(marked.markers.map((marker) => marker.label)).toEqual(["[2, p. 14]", "[2]–[3]"]);
    expect(marked.markers[1]?.citations.map((each) => each.document_title)).toEqual([
      "Cell Biology",
      "Genetics",
    ]);
  });

  it("counts offsets in UTF-16 code units, as the backend sends them", () => {
    const content = 'Emoji 😀 then "q" [1].';
    const start = content.indexOf("[1]");
    const marked = markCitations(
      content,
      [{ start, end: start + 3, citation_ids: [A] }],
      [citation(A)],
    );
    expect(marked.markers.map((marker) => marker.label)).toEqual(["[1]"]);
  });

  it("leaves as text a marker that is not a bracket, overlaps another, or names an unknown source", () => {
    const content = '"q" [1] and "r" [2].';
    const one = content.indexOf("[1]");
    const two = content.indexOf("[2]");
    const marked = markCitations(
      content,
      [
        { start: one - 2, end: one + 3, citation_ids: [A] }, // not a bracket
        { start: one, end: one + 3, citation_ids: [A] },
        { start: one + 1, end: one + 3, citation_ids: [A] }, // overlaps the one before
        { start: two, end: two + 3, citation_ids: [B] }, // not among the citations
        { start: two, end: 999, citation_ids: [A] }, // past the end
      ],
      [citation(A)],
    );
    expect(marked.text).toBe('"q" \uE0000\uE001 and "r" [2].');
    expect(marked.markers).toHaveLength(1);
  });

  it("never lets an answer forge a sentinel of its own", () => {
    const content = "Forged \uE0000\uE001 here.";
    const marked = markCitations(content, [], [citation(A)]);
    expect(marked.text).toBe("Forged \uFFFD0\uFFFD here.");
    expect(marked.text).not.toMatch(/[\uE000\uE001]/);
  });

  it("keeps the text as it is when the answer has no resolved marker", () => {
    expect(markCitations('"q" [1]', [], [])).toEqual({ text: '"q" [1]', markers: [] });
  });
});

describe("rehypeCitations", () => {
  const markers = [{ label: "[1]", citations: [citation(A)] }];

  it("turns a sentinel into a citation element, and back into its words in code or a link", () => {
    const tree: Root = {
      type: "root",
      children: [
        {
          type: "element",
          tagName: "p",
          properties: {},
          children: [{ type: "text", value: "Said \uE0000\uE001." }],
        },
        {
          type: "element",
          tagName: "code",
          properties: {},
          children: [{ type: "text", value: "x\uE0000\uE001" }],
        },
        {
          type: "element",
          tagName: "a",
          properties: { href: "https://example.org" },
          children: [{ type: "text", value: "see \uE0000\uE001" }],
        },
      ],
    };
    rehypeCitations({ markers })(tree);
    expect(tree.children[0]).toMatchObject({
      children: [
        { type: "text", value: "Said " },
        { type: "element", tagName: "sup", properties: { dataCitation: "0" } },
        { type: "text", value: "." },
      ],
    });
    expect(tree.children[1]).toMatchObject({ children: [{ type: "text", value: "x[1]" }] });
    expect(tree.children[2]).toMatchObject({ children: [{ type: "text", value: "see [1]" }] });
  });
});
