import { createPlateEditor } from "platejs/react";
import { describe, expect, it } from "vitest";
import { fromEditor, toEditor } from "./content";
import { WRITER_PLUGINS } from "./schema";

/**
 * What a paste from a word processor or a web page becomes (31-writer-architecture.md §10.3): headings,
 * lists, links and emphasis kept as the backend's model holds them, a nested list flattened into one
 * level without gluing its items' words together, and a link the backend would drop kept as words.
 */

function paste(html: string) {
  const editor = createPlateEditor({ plugins: WRITER_PLUGINS, value: toEditor({ blocks: [] }) });
  editor.tf.select(editor.api.start([]));
  const data = {
    types: ["text/html", "text/plain"],
    getData: (type: string) => (type === "text/html" ? html : ""),
  };
  // A clipboard's data, as the browser hands it over; only what Plate reads of it is given.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a stand-in for the browser's DataTransfer, which jsdom lacks.
  editor.tf.insertData(data as unknown as DataTransfer);
  return fromEditor(editor.children);
}

describe("pasting", () => {
  it("keeps headings, paragraphs, lists, links and emphasis", () => {
    const pasted = paste(
      "<h2>Results</h2><p>The <b>main</b> finding, <em>in short</em>, is <a href='https://example.org'>here</a>.</p><ul><li>One</li><li>Two</li></ul><ol><li>First</li></ol>",
    );
    expect(pasted.blocks).toEqual([
      { type: "heading", level: 2, text: "Results" },
      {
        type: "paragraph",
        runs: [
          { text: "The " },
          { text: "main", bold: true },
          { text: " finding, " },
          { text: "in short", italic: true },
          { text: ", is " },
          { text: "here", link: "https://example.org" },
          { text: "." },
        ],
      },
      { type: "bullet_list", items: [[{ text: "One" }], [{ text: "Two" }]] },
      { type: "numbered_list", items: [[{ text: "First" }]] },
    ]);
  });

  it("flattens a nested list into one level, each item its own", () => {
    const pasted = paste("<ul><li>Outer<ul><li>Inner one</li><li>Inner two</li></ul></li></ul>");
    expect(pasted.blocks).toEqual([
      {
        type: "bullet_list",
        items: [[{ text: "Outer" }], [{ text: "Inner one" }], [{ text: "Inner two" }]],
      },
    ]);
  });

  it("keeps a link the backend would drop as its words", () => {
    const pasted = paste("<p>Run <a href='javascript:alert(1)'>this</a>.</p>");
    expect(pasted.blocks).toEqual([{ type: "paragraph", runs: [{ text: "Run this." }] }]);
  });
});
