import { describe, expect, it } from "vitest";
import {
  blockKey,
  contentProblem,
  type DocContent,
  docContentSchema,
  fromEditor,
  isParagraph,
  LIMITS,
  sameContent,
  toEditor,
} from "./content";

const CHUNK = "0b7c3f7e-8d0a-4c55-9a2e-1f6a7b8c9d0e";

/** A document with every kind of block the backend stores, as `writer_content.py` dumps it. */
const document: DocContent = {
  blocks: [
    { type: "heading", level: 1, text: "Photosynthesis" },
    {
      type: "paragraph",
      runs: [
        { text: "Light is " },
        { text: "absorbed", bold: true },
        { text: " by " },
        { text: "chlorophyll", italic: true, link: "https://example.org/c" },
        { text: " (see ", link: "https://example.org/c" },
        { text: "the source", citation: { chunk_id: CHUNK, quote: "absorbs light", page: 4 } },
        { text: ")." },
      ],
    },
    { type: "bullet_list", items: [[{ text: "Water" }], [{ text: "ثاني أكسيد الكربون" }]] },
    { type: "numbered_list", items: [[{ text: "First" }], [{ text: "Second" }]], start: 3 },
    { type: "diagram", format: "mermaid", spec: "graph TD; A-->B" },
    { type: "heading", level: 3, text: "الخلاصة" },
  ],
};

describe("the editor's tree and the stored content", () => {
  it("parses every block the backend stores", () => {
    expect(docContentSchema.safeParse(document).success).toBe(true);
  });

  it("goes to the editor and back without losing or adding anything", () => {
    expect(fromEditor(toEditor(document))).toEqual(document);
  });

  it("puts linked runs inside one link, and keeps formatting and citations on their text", () => {
    const [, paragraph] = toEditor(document);
    expect(paragraph).toEqual({
      type: "p",
      children: [
        { text: "Light is " },
        { text: "absorbed", bold: true },
        { text: " by " },
        {
          type: "a",
          url: "https://example.org/c",
          children: [{ text: "chlorophyll", italic: true }, { text: " (see " }],
        },
        { text: "the source", citation: { chunk_id: CHUNK, quote: "absorbs light", page: 4 } },
        { text: ")." },
      ],
    });
  });

  it("opens an empty document as one empty paragraph, and saves that as empty", () => {
    expect(toEditor({ blocks: [] })).toEqual([{ type: "p", children: [{ text: "" }] }]);
    expect(fromEditor([{ type: "p", children: [{ text: "" }] }])).toEqual({ blocks: [] });
  });

  it("keeps a block it does not know exactly as it came", () => {
    const other = { type: "timeline", rows: [["a"]] };
    const parsed = docContentSchema.parse({ blocks: [other] });
    expect(fromEditor(toEditor(parsed))).toEqual({ blocks: [other] });
  });

  it("refuses a known block in the wrong shape rather than treating it as unknown", () => {
    expect(docContentSchema.safeParse({ blocks: [{ type: "paragraph" }] }).success).toBe(false);
  });

  it("joins neighbouring text with the same formatting and drops empty text", () => {
    expect(
      fromEditor([
        {
          type: "p",
          children: [
            { text: "a", bold: true },
            { text: "" },
            { text: "b", bold: true },
            { text: "c" },
          ],
        },
      ]),
    ).toEqual({
      blocks: [{ type: "paragraph", runs: [{ text: "ab", bold: true }, { text: "c" }] }],
    });
  });

  it("splits a run longer than the backend's bound without changing its words", () => {
    const text = "ع".repeat(LIMITS.runText + 5);
    const saved = fromEditor([{ type: "p", children: [{ text, bold: true }] }]);
    const block = saved.blocks[0];
    if (block === undefined || !isParagraph(block)) throw new Error("expected a paragraph");
    expect(block.runs).toHaveLength(2);
    expect(block.runs.map((run) => run.text).join("")).toBe(text);
    expect(block.runs.every((run) => run.bold === true)).toBe(true);
  });

  it("splits a list longer than the backend's bound into lists that keep its numbering", () => {
    const items = Array.from({ length: LIMITS.listItems + 3 }, (_, index) => ({
      type: "li" as const,
      children: [{ text: `item ${index}` }],
    }));
    const saved = fromEditor([{ type: "ol", children: items }]);
    expect(saved.blocks).toHaveLength(2);
    expect(saved.blocks[1]).toMatchObject({ type: "numbered_list", start: LIMITS.listItems + 1 });
  });

  it("names what the backend would refuse, by where it is", () => {
    expect(
      contentProblem({ blocks: [{ type: "heading", level: 2, text: "x".repeat(501) }] }),
    ).toEqual({ kind: "headingTooLong", position: 1 });
    expect(contentProblem(document)).toBeNull();
  });

  it("compares blocks by value, whatever order their keys came in and however defaults were written", () => {
    expect(blockKey({ type: "paragraph", runs: [{ text: "a", bold: false }] })).toBe(
      blockKey({ runs: [{ text: "a" }], type: "paragraph" }),
    );
    expect(sameContent(document, structuredClone(document))).toBe(true);
    // A list that states the default start, as a model's whole answer does, is the same list.
    expect(
      blockKey({ type: "bullet_list", items: [[{ text: "a", citation: null }]], start: 1 }),
    ).toBe(blockKey({ type: "bullet_list", items: [[{ text: "a" }]] }));
    expect(sameContent(document, { blocks: document.blocks.slice(1) })).toBe(false);
  });
});
