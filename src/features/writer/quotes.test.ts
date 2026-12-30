import { createPlateEditor } from "platejs/react";
import { describe, expect, it } from "vitest";
import type { DocContent } from "./content";
import { toEditor } from "./content";
import { findInSheet, findInSlides, findInText, quoteWords } from "./quotes";
import { WRITER_PLUGINS } from "./schema";
import type { SheetContent } from "./sheet";
import type { SlidesContent } from "./slides";

function editorOf(content: DocContent) {
  return createPlateEditor({ plugins: WRITER_PLUGINS, value: toEditor(content) });
}

describe("words feedback quotes, found where they stand", () => {
  const editor = editorOf({
    blocks: [
      { type: "heading", level: 1, runs: [{ text: "Energy" }] },
      {
        type: "paragraph",
        runs: [{ text: "Plants turn " }, { text: "light", bold: true }, { text: " into energy." }],
      },
      { type: "bullet_list", items: [[{ text: "Water" }], [{ text: "Air" }]] },
    ],
  });

  it("selects exactly them, across the runs a mark splits", () => {
    const range = findInText(editor, "turn light into");
    expect(range === null ? null : editor.api.string(range)).toBe("turn light into");
  });

  it("finds them whatever marks and breaks the document's plain text put between them", () => {
    expect(findInText(editor, "- Water\n- Air")).not.toBeNull();
    expect(findInText(editor, "“Plants  turn light”")).not.toBeNull();
  });

  it("answers that they are gone once they were rewritten", () => {
    expect(findInText(editor, "Animals eat plants")).toBeNull();
    expect(findInText(editor, "…")).toBeNull();
  });

  it("finds a slide by its title or a point, without the outline's marks", () => {
    const deck: SlidesContent = {
      slides: [
        { title: "Start", bullets: [] },
        { title: "Causes", bullets: ["Drought", "War"], notes: "Pause here." },
      ],
    };
    expect(findInSlides(deck, "[slide 2] Causes")).toEqual({
      slide: 1,
      field: "title",
      start: 0,
      end: 6,
    });
    expect(findInSlides(deck, "- War")).toEqual({ slide: 1, field: 1, start: 0, end: 3 });
    expect(findInSlides(deck, "[slide 2] Causes\n- Drought")).toEqual({
      slide: 1,
      field: "title",
      start: 0,
      end: 6,
    });
    expect(findInSlides(deck, "[notes] here.")).toEqual({
      slide: 1,
      field: "notes",
      start: 6,
      end: 10,
    });
    expect(findInSlides(deck, "- Peace")).toBeNull();
    expect(quoteWords("slides", "[slide 2] Causes\n- War")).toBe("Causes\nWar");
  });

  it("finds a cell by its address, and only while it still says it", () => {
    const sheet: SheetContent = {
      sheets: [
        { name: "One", cells: { A1: { value: "Rent" } } },
        { name: "Two", cells: { B2: { value: 40 } } },
      ],
    };
    expect(findInSheet(sheet, "B2\t40")).toEqual({ tab: 1, point: { row: 2, column: 2 } });
    expect(findInSheet(sheet, "B2\t41")).toBeNull();
    expect(quoteWords("sheet", "B2\t40")).toBe("B2: 40");
  });
});
