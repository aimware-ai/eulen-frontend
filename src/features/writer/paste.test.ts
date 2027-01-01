import { createPlateEditor } from "platejs/react";
import { describe, expect, it } from "vitest";
import { type Block, fromEditor, toEditor } from "./content";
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

/** A paragraph as the editor's HTML has it. */
const line = (words: string, attributes = "") =>
  `<p data-slate-node="element"${attributes}><span data-slate-node="text"><span data-slate-leaf="true"><span data-slate-string="true">${words}</span></span></span></p>`;
const OURS = ' class="slate-p eulen-writer-p"';
const OTHERS = ' class="slate-p"';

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

  // Firefox hands over no format but these two, and Plate made of them a block with no type, inside a
  // paragraph, which crashed the page.
  it("takes text copied from Writer as it was, where the browser gives its HTML alone", () => {
    const blocks: Block[] = [
      { type: "paragraph", runs: [{ text: "One." }] },
      {
        type: "paragraph",
        runs: [
          { text: "As " },
          { text: "(Hale, 2021)", reference: "0b9d5c52-2a4e-4b57-8f0e-1c9f6f0f7a10" },
          { text: " say." },
        ],
      },
    ];
    const fragment = btoa(encodeURIComponent(JSON.stringify(toEditor({ blocks }))));
    const pasted = paste(
      line("One.", OURS) +
        line("As (Hale, 2021) say.", `${OURS} data-slate-fragment="${fragment}"`),
    );
    expect(pasted.blocks).toEqual(blocks);
  });

  it("makes paragraphs of another editor's blocks, whatever they are", () => {
    const pasted = paste(
      line("One.", OTHERS) + line("Two.", `${OTHERS} data-slate-fragment="JTVCJTVE"`),
    );
    expect(pasted.blocks).toEqual([
      { type: "paragraph", runs: [{ text: "One." }] },
      { type: "paragraph", runs: [{ text: "Two." }] },
    ]);
  });
});
