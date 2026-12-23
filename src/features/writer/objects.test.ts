import { createPlateEditor, type PlateEditor } from "platejs/react";
import { describe, expect, it } from "vitest";
import { type DocContent, type EditorValue, fromEditor, toEditor } from "./content";
import {
  addParagraph,
  atClosedTop,
  bareTex,
  changeFormula,
  insertBibliography,
  insertCode,
  insertFormula,
  insertTable,
  listReference,
} from "./insert";
import { languageOf, referencesIn, writeReferences } from "./references";
import { WRITER_PLUGINS } from "./schema";
import {
  addColumn,
  addRow,
  removeColumn,
  removeRow,
  stepCell,
  tablePlace,
  toggleHeader,
} from "./tables";

/** What a document holds besides text (32-writer.md §4.9, §4.10): put in, edited, and saved as it is. */

const A = "7d2a4f60-1b8e-4c2d-9e3f-5a6b7c8d9e0a";
const B = "7d2a4f60-1b8e-4c2d-9e3f-5a6b7c8d9e0b";
const C = "7d2a4f60-1b8e-4c2d-9e3f-5a6b7c8d9e0c";

function open(content: DocContent): PlateEditor {
  const editor = createPlateEditor({ plugins: WRITER_PLUGINS, value: toEditor(content) });
  editor.tf.select(editor.api.end([]));
  return editor;
}
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the editor's tree, kept to its shape by the normalizer.
const valueOf = (editor: PlateEditor) => editor.children as EditorValue;
const saved = (editor: PlateEditor) => fromEditor(valueOf(editor));
const words = (text: string): DocContent => ({ blocks: [{ type: "paragraph", runs: [{ text }] }] });
const cell = (text: string) => (text === "" ? [] : [{ text }]);
const grid = (...rows: string[][]): DocContent => ({
  blocks: [{ type: "table", header: true, rows: rows.map((row) => row.map(cell)) }],
});
const at = (editor: PlateEditor, path: number[], offset = 0) => editor.tf.select({ path, offset });

function paste(editor: PlateEditor, types: Record<string, string>) {
  const data = {
    types: Object.keys(types),
    files: [],
    getData: (type: string) => types[type] ?? "",
  };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a stand-in for the browser's DataTransfer, which jsdom lacks.
  editor.tf.insertData(data as unknown as DataTransfer);
}

const cited = (reference: string, text: string) => ({ text, reference });
const wrote = (item_id: string, entry: string, number: number | null = null) => ({
  item_id,
  entry: [{ text: entry, italic: false }],
  in_text: [{ text: number === null ? `(${entry})` : `[${number}]`, italic: false }],
  number,
});

const essay = (): DocContent => ({
  blocks: [
    {
      type: "paragraph",
      runs: [{ text: "One " }, cited(B, "(old)"), { text: " two " }, cited(A, "(old)")],
    },
    { type: "table", header: true, rows: [[[cited(B, "(old)")]]] },
    {
      type: "bibliography",
      entries: [{ reference: C, runs: [{ text: "C." }], listed: true }],
    },
  ],
  citation_style: "apa",
});

describe("what comes from the backend", () => {
  it("goes through the editor unchanged", () => {
    const content: DocContent = {
      blocks: [
        {
          type: "paragraph",
          runs: [
            { text: "Energy is " },
            { text: "E=mc^2", math: true },
            { text: " " },
            { text: "(Kay, ", reference: A },
            { text: "Notes", italic: true, reference: A },
            { text: ")", reference: A },
          ],
        },
        { type: "table", header: false, rows: [[[{ text: "a", bold: true }], []]] },
        { type: "code", language: "python", text: "for x in y:\n    pass" },
        { type: "math", tex: "\\int x" },
        { type: "bibliography", entries: [{ reference: A, runs: [{ text: "Kay." }] }] },
      ],
      citation_style: "mla",
    };
    expect(saved(open(content))).toEqual(content);
  });

  it("does not save the line kept after a table, until something is written on it", () => {
    const editor = open(grid(["a", "b"]));
    expect(editor.children).toHaveLength(2);
    expect(saved(editor)).toEqual(grid(["a", "b"]));
    editor.tf.insertText("After");
    expect(saved(editor).blocks[1]).toEqual({ type: "paragraph", runs: [{ text: "After" }] });
  });
});

describe("tables", () => {
  it("is put in after the paragraph, or in an empty one's place, and typed in", () => {
    const editor = open(words("Before"));
    insertTable(editor);
    editor.tf.insertText("Name");
    expect(saved(editor).blocks[1]).toEqual({
      type: "table",
      header: true,
      rows: [
        [[{ text: "Name" }], [], []],
        [[], [], []],
        [[], [], []],
      ],
    });
    const empty = open({ blocks: [] });
    insertTable(empty);
    expect(saved(empty).blocks).toHaveLength(1);
  });

  it("gains and loses rows and columns where the caret is", () => {
    const editor = open(grid(["a", "b"], ["c", "d"]));
    at(editor, [0, 1, 0, 0]);
    addRow(editor, "above");
    expect(tablePlace(editor)).toMatchObject({ row: 1, column: 0, rows: 3 });
    addColumn(editor, "after");
    expect(saved(editor)).toEqual(grid(["a", "", "b"], ["", "", ""], ["c", "", "d"]));
    removeRow(editor);
    removeColumn(editor);
    toggleHeader(editor);
    expect(saved(editor)).toEqual({
      blocks: [
        { type: "table", header: false, rows: [["a", "b"].map(cell), ["c", "d"].map(cell)] },
      ],
    });
  });

  it("goes when its last row does", () => {
    const editor = open(grid(["a"]));
    at(editor, [0, 0, 0, 0]);
    removeRow(editor);
    expect(saved(editor)).toEqual({ blocks: [] });
  });

  it("steps from cell to cell and lets go at either end", () => {
    const editor = open(grid(["a", "b"]));
    at(editor, [0, 0, 0, 0]);
    expect(stepCell(editor, -1)).toBe(false);
    expect(stepCell(editor, 1)).toBe(true);
    expect(tablePlace(editor)?.column).toBe(1);
    expect(stepCell(editor, 1)).toBe(false);
  });

  it("keeps Enter, Backspace, Delete and a paste inside the cell", () => {
    const editor = open(grid(["ab", "c"]));
    at(editor, [0, 0, 0, 0], 1);
    editor.tf.insertBreak();
    expect(saved(editor)).toEqual(grid(["a\nb", "c"]));
    at(editor, [0, 0, 1, 0], 0);
    editor.tf.deleteBackward("character");
    at(editor, [0, 0, 0, 0], 3);
    editor.tf.deleteForward("character");
    expect(saved(editor)).toEqual(grid(["a\nb", "c"]));
    at(editor, [0, 0, 1, 0], 1);
    paste(editor, { "text/html": "<p>one</p><p>two</p>", "text/plain": "one\ntwo" });
    expect(saved(editor)).toEqual(grid(["a\nb", "cone\ntwo"]));
  });

  it("is emptied, never broken, by deleting across it", () => {
    const editor = open({
      blocks: [...words("Before").blocks, ...grid(["a", "b"], ["c", "d"]).blocks],
    });
    editor.tf.select({
      anchor: { path: [0, 0], offset: 3 },
      focus: { path: [1, 1, 0, 0], offset: 1 },
    });
    editor.tf.deleteFragment();
    expect(saved(editor).blocks).toEqual([
      ...words("Bef").blocks,
      ...grid(["", ""], ["", "d"]).blocks,
    ]);
  });

  it("is pasted from a page or a word processor, its rows made one width", () => {
    const editor = open({ blocks: [] });
    paste(editor, {
      "text/html":
        "<table><thead><tr><th>Name</th><th>Mark</th></tr></thead><tbody><tr><td><p>Sara</p><p>Ali</p></td><td><b>9</b></td></tr><tr><td>Omar</td></tr></tbody></table>",
    });
    expect(saved(editor).blocks[0]).toEqual({
      type: "table",
      header: true,
      rows: [
        [[{ text: "Name" }], [{ text: "Mark" }]],
        [[{ text: "Sara\nAli" }], [{ text: "9", bold: true }]],
        [[{ text: "Omar" }], []],
      ],
    });
  });
});

describe("code", () => {
  it("keeps its lines and takes no formatting", () => {
    const editor = open({ blocks: [] });
    insertCode(editor);
    editor.tf.insertText("a = 1");
    editor.tf.insertBreak();
    editor.tf.insertText("b = 2");
    editor.tf.select([0]);
    editor.tf.addMark("bold", true);
    expect(saved(editor)).toEqual({ blocks: [{ type: "code", text: "a = 1\nb = 2" }] });
  });

  it("is pasted whole, and becomes a paragraph when emptied with Backspace", () => {
    const editor = open({ blocks: [] });
    paste(editor, { "text/html": "<pre><code>if x:\n    <span>y</span>()</code></pre>" });
    expect(saved(editor).blocks[0]).toEqual({ type: "code", text: "if x:\n    y()" });
    const empty = open({ blocks: [{ type: "code", text: "" }] });
    at(empty, [0, 0]);
    empty.tf.deleteBackward("character");
    expect(saved(empty).blocks[0]).toEqual({ type: "paragraph", runs: [{ text: "" }] });
  });

  it("can be written above and below", () => {
    const editor = open({
      blocks: [
        { type: "code", text: "x" },
        { type: "code", text: "y" },
      ],
    });
    at(editor, [0, 0]);
    expect(atClosedTop(editor)).toBe(true);
    addParagraph(editor, "first");
    editor.tf.insertText("Top");
    at(editor, [1, 0]);
    addParagraph(editor, "after");
    editor.tf.insertText("Between");
    expect(saved(editor).blocks.map((block) => block.type)).toEqual([
      "paragraph",
      "code",
      "paragraph",
      "code",
    ]);
  });
});

describe("formulas", () => {
  it("drops the delimiters a formula is copied with", () => {
    expect(["$x$", "$$x$$", "\\(x\\)", "\\[ x \\]", "x"].map(bareTex)).toEqual(
      Array.from({ length: 5 }, () => "x"),
    );
    expect(bareTex("$a$ and $b$")).toBe("$a$ and $b$");
  });

  it("stands in the sentence or on its own line, and changes between them", () => {
    const editor = open(words("Take "));
    insertFormula(editor, { tex: "x^2", display: false });
    editor.tf.insertText(" now");
    expect(saved(editor).blocks[0]).toEqual({
      type: "paragraph",
      runs: [{ text: "Take " }, { text: "x^2", math: true }, { text: " now" }],
    });
    changeFormula(editor, [0, 1], { tex: "y", display: true });
    expect(saved(editor).blocks[1]).toEqual({ type: "math", tex: "y" });
    changeFormula(editor, [1], { tex: "z", display: false });
    expect(saved(editor).blocks[1]).toEqual({
      type: "paragraph",
      runs: [{ text: "z", math: true }],
    });
  });

  it("becomes its words where only plain text can stand", () => {
    const editor = open({
      blocks: [{ type: "paragraph", runs: [{ text: "On " }, { text: "x", math: true }] }],
    });
    editor.tf.setNodes({ type: "h1" }, { at: [0] });
    expect(saved(editor).blocks).toEqual([{ type: "heading", level: 1, text: "On x" }]);
  });
});

describe("references", () => {
  it("are read in the order the text cites them, with those only listed after", () => {
    expect(referencesIn(toEditor(essay()))).toEqual({
      cited: [B, A],
      listed: [C],
      style: "apa",
      hasBibliography: true,
    });
  });

  it("are written in the text and listed as their style orders them", () => {
    const editor = open(essay());
    writeReferences(
      editor,
      [B, A, C],
      [wrote(A, "A."), wrote(B, "B."), wrote(C, "C.")],
      "mla",
      true,
    );
    const content = saved(editor);
    expect(content.citation_style).toBe("mla");
    expect(content.blocks[0]).toMatchObject({
      runs: [{}, cited(B, "(B.)"), {}, cited(A, "(A.)")],
    });
    expect(content.blocks[2]).toEqual({
      type: "bibliography",
      entries: [
        { reference: A, runs: [{ text: "A." }] },
        { reference: B, runs: [{ text: "B." }] },
        { reference: C, runs: [{ text: "C." }], listed: true },
      ],
    });
    // A change of style is one step back, style and all.
    editor.tf.undo();
    expect(saved(editor)).toEqual(essay());
  });

  it("keep what was written of one that left the Library, with a number no other has", () => {
    const editor = open(essay());
    writeReferences(editor, [B, A, C], [wrote(B, "B.", 1), wrote(A, "A.", 2)], "ieee", false);
    expect(saved(editor).blocks[2]).toEqual({
      type: "bibliography",
      entries: [
        { reference: B, runs: [{ text: "[1] " }, { text: "B." }] },
        { reference: A, runs: [{ text: "[2] " }, { text: "A." }] },
        { reference: C, runs: [{ text: "[3] " }, { text: "C." }], listed: true },
      ],
    });
    // Written again, it is numbered once, not twice.
    writeReferences(editor, [B, C], [wrote(B, "B.", 1)], "ieee", false);
    expect(saved(editor).blocks[2]).toMatchObject({
      entries: [{ reference: B }, { reference: C, runs: [{ text: "[2] " }, { text: "C." }] }],
    });
  });

  it("are brought up to date without a step of Undo", () => {
    const editor = open(words("Text"));
    editor.tf.insertText(" more");
    const steps = editor.history.undos.length;
    writeReferences(editor, [], [], "apa", false);
    expect(editor.history.undos).toHaveLength(steps);
  });

  it("are listed at the document's end, once each", () => {
    const editor = open(words("Text"));
    insertBibliography(editor, "References", "apa");
    listReference(editor, { reference: C, runs: [{ text: "C." }] });
    listReference(editor, { reference: C, runs: [{ text: "C." }] });
    insertBibliography(editor, "References", "apa");
    expect(saved(editor)).toEqual({
      blocks: [
        ...words("Text").blocks,
        { type: "heading", level: 2, text: "References" },
        {
          type: "bibliography",
          entries: [{ reference: C, runs: [{ text: "C." }], listed: true }],
        },
      ],
      citation_style: "apa",
    });
  });

  it("follow the document's own language", () => {
    expect(languageOf(toEditor(words("هذا مقال عن الخلية and DNA")))).toBe("ar");
    expect(languageOf(toEditor(words("An essay on الخلية")))).toBe("en");
  });
});
