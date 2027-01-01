import { createPlateEditor } from "platejs/react";
import { describe, expect, it } from "vitest";
import { type Block, fromEditor, toEditor } from "./content";
import { WRITER_PLUGINS } from "./schema";

/**
 * What a paste from a word processor or a web page becomes (31-writer-architecture.md §10.3): headings,
 * lists, links and emphasis kept as the backend's model holds them, a nested list flattened into one
 * level without gluing its items' words together, and a link the backend would drop kept as words.
 */

function paste(
  html: string,
  {
    into = [],
    at = [0],
    own = "",
    plain = "",
  }: { into?: Block[]; at?: number[]; own?: string; plain?: string } = {},
) {
  const editor = createPlateEditor({ plugins: WRITER_PLUGINS, value: toEditor({ blocks: into }) });
  editor.tf.select(editor.api.end(at));
  const data = {
    types: ["text/html", "text/plain"],
    files: [],
    getData: (type: string) =>
      ({ "text/html": html, "application/x-slate-fragment": own, "text/plain": plain })[type] ?? "",
  };
  // A clipboard's data, as the browser hands it over; only what Plate reads of it is given.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a stand-in for the browser's DataTransfer, which jsdom lacks.
  editor.tf.insertData(data as unknown as DataTransfer);
  return fromEditor(editor.children);
}

/** A paragraph as the editor's HTML has it. */
const line = (words: string, attributes = "") =>
  `<p data-slate-node="element"${attributes}><span data-slate-node="text"><span data-slate-leaf="true"><span data-slate-string="true">${words}</span></span></span></p>`;
/** A line the editor holds only the caret in, and what another page wrote there. */
const caretLine = (words: string) =>
  `<span data-slate-node="text"><span data-slate-leaf="true"><span data-slate-zero-width="n">\uFEFF${words}<br></span></span></span>`;
const lines = (...words: string[]) =>
  words.map((text) => ({ type: "paragraph", runs: [{ text }] }));
const said = (html: string) => paste(html).blocks;
const item = (html: string) => said(`<ul><li>${html}</li></ul>`);
const list = (...items: string[]) => [
  { type: "bullet_list", items: items.map((text) => [{ text }]) },
];
const code = (html: string) => said(`<pre>${html}</pre>`);
const coded = (words: string) => [{ type: "code", text: words }];
const fragmentOf = (nodes: unknown) => btoa(encodeURIComponent(JSON.stringify(nodes)));
const inP = (child: unknown) => [{ type: "p", children: [{ text: "" }, child, { text: "" }] }];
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

  it("takes no element for an object of ours by its marks or its class", () => {
    const kinds = ["reference", "formula", "math", "diagram", "bibliography", "other", "code"];
    const marked = 'data-slate-node="element" data-slate-void="true" data-slate-inline="true"';
    for (const kind of kinds) {
      for (const marks of ["", marked]) {
        const pasted = paste(`<p>See <span class="slate-${kind}" ${marks}>this</span>.</p>`);
        expect(pasted.blocks).toEqual([{ type: "paragraph", runs: [{ text: "See this." }] }]);
      }
    }
  });

  it("keeps words written in another page where the editor held only the caret", () => {
    const pasted = paste(
      `<p data-slate-node="element">${caretLine("New line")}</p><ul data-slate-node="element"><li data-slate-node="element">${caretLine("New item")}</li></ul><p data-slate-node="element">${caretLine("")}</p>${line("End")}`,
    );
    expect(pasted.blocks).toEqual([
      { type: "paragraph", runs: [{ text: "New line" }] },
      { type: "bullet_list", items: [[{ text: "New item" }]] },
      { type: "paragraph", runs: [{ text: "" }] },
      { type: "paragraph", runs: [{ text: "End" }] },
    ]);
  });

  it("keeps lines apart that a page marks as boxes", () => {
    expect(said("<div>One</div><div>Two</div>")).toEqual(lines("One", "Two"));
    // As mail programs write it: the first line outside any box, and an empty one as a break.
    expect(said("<div>One<div>Two</div><div><br></div><div>Three</div></div>")).toEqual(
      lines("One", "Two", "Three"),
    );
    expect(said("<section><h2>Head</h2><div>Body <b>x</b></div></section>")).toEqual([
      { type: "heading", level: 2, text: "Head" },
      { type: "paragraph", runs: [{ text: "Body " }, { text: "x", bold: true }] },
    ]);
    expect(said("<pre><div>a = 1</div><div>b = 2</div>\n<div>c = 3</div></pre>")).toEqual([
      { type: "code", text: "a = 1\nb = 2\nc = 3" },
    ]);
    expect(said("<ul><li><div>One</div></li><li><div>Two</div></li></ul>")).toEqual([
      { type: "bullet_list", items: [[{ text: "One" }], [{ text: "Two" }]] },
    ]);
    expect(
      said("<table><tr><td><div>a</div></td><td><div>b</div></td></tr></table>"),
    ).toMatchObject([{ type: "table", rows: [[[{ text: "a" }], [{ text: "b" }]]] }]);
  });

  it("breaks a line where a browser would, and only there", () => {
    expect(item("<div>One</div><ul><li>Two</li></ul>")).toEqual(list("One", "Two"));
    expect(item("<div><div>One</div></div><div><div>Two</div></div>")).toEqual(list("One\nTwo"));
    expect(item("\n  <div>One</div>\n  <div>Two</div>\n")).toEqual(list("One\nTwo"));
    expect(item("<div>One</div><div><br></div><div>Two</div>")).toEqual(list("One\n\nTwo"));
    expect(item("<a href='#'><div>One</div></a><a href='#'><div>Two</div></a>")).toEqual(
      list("One\nTwo"),
    );
    expect(item("<span>One</span><br><span>Two</span>")).toEqual(list("One\nTwo"));
    expect(code("<code><div>a</div><div><br></div><div>b</div></code>")).toEqual(coded("a\n\nb"));
    expect(code("x\n<div>a</div><div>b</div>")).toEqual(coded("x\na\nb"));
    expect(code("<div>a\n</div><div>b</div>")).toEqual(coded("a\nb"));
  });

  it("keeps the lines of quoted mail and of highlighted code apart", () => {
    expect(
      said(
        "<blockquote type='cite'>Hello<br><blockquote type='cite'>Old<br></blockquote>Answer<br></blockquote>",
      ),
    ).toEqual(lines("Hello", "Old", "Answer"));
    expect(item("Said:<br><blockquote>quote<br></blockquote>after")).toEqual(
      list("Said:\nquote\nafter"),
    );
    expect(
      code(
        "<code><div><span>def</span><span> f():\n</span></div><div><span>    </span><span>return 1\n</span></div></code>",
      ),
    ).toEqual(coded("def f():\n    return 1"));
    expect(code("<span>a\n\n</span><span>b<br>\nc</span>")).toEqual(coded("a\n\nb\n\nc"));
  });

  it("keeps code as written in a box that Chromium marks as it copies it", () => {
    expect(
      said("<div style='white-space: normal'><div><pre><code>a\n\n  b</code></pre></div></div>"),
    ).toEqual(coded("a\n\n  b"));
  });

  it("keeps the indentation of code copied from an editor", () => {
    const html =
      "<div style='white-space: pre;'><div><span>def f(x):</span></div><div><span>    </span><span>if</span><span> x:</span></div><div><span>        return 1</span></div><br><div><span>f(1)</span></div></div>";
    expect(said(html)).toEqual(lines("def f(x):", "    if x:", "        return 1", "f(1)"));
    const plain = "def f(x):\r\n    if x:\r\n        return 1\r\n\r\nf(1)";
    expect(paste(html, { into: [{ type: "code", text: "" }], plain }).blocks).toEqual([
      { type: "code", text: "def f(x):\n    if x:\n        return 1\n\nf(1)" },
    ]);
  });

  it("drops the break a browser adds at the end of a line", () => {
    expect(paste("<ul><li>One<br></li><li>Two</li></ul><p>End<br></p>").blocks).toEqual([
      { type: "bullet_list", items: [[{ text: "One" }], [{ text: "Two" }]] },
      { type: "paragraph", runs: [{ text: "End" }] },
    ]);
  });

  it("takes as bold or italic what its own style does not call plain", () => {
    const pasted = paste(
      "<b style='font-weight:normal'><p><span style='font-weight:400'>Plain </span><span style='font-weight:700'>bold</span></p><p><i style='font-style:normal'>upright</i> <strong style='font-weight:400'>light</strong></p></b>",
    );
    expect(pasted.blocks).toEqual([
      { type: "paragraph", runs: [{ text: "Plain " }, { text: "bold", bold: true }] },
      { type: "paragraph", runs: [{ text: "upright light" }] },
    ]);
  });

  it.each([
    ["added before it", (copied: string) => `<p>Dear prof,</p>${copied}`, ["Dear prof,", "Sleep"]],
    ["added after it", (copied: string) => `${copied}<p>Thanks.</p>`, ["Sleep", "Thanks."]],
    ["changed in it", (copied: string) => copied.replace("Sleep", "Rest"), ["Rest"]],
    ["taken out of it", (copied: string) => copied.replace("Sleep", "Sl"), ["Sl"]],
  ])("pastes what another page holds where words were %s", (_, elsewhere, words) => {
    const fragment = fragmentOf([{ type: "p", children: [{ text: "Sleep" }] }]);
    const pasted = paste(elsewhere(line("Sleep", ` data-slate-fragment="${fragment}"`)));
    expect(pasted.blocks).toEqual(words.map((text) => ({ type: "paragraph", runs: [{ text }] })));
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
    const fragment = fragmentOf(toEditor({ blocks }));
    const pasted = paste(
      line("One.", OURS) +
        line(
          'As <span data-slate-inline="true" data-slate-void="true">(Hale, 2021)</span> say.',
          `${OURS} data-slate-fragment="${fragment}"`,
        ),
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

  it("keeps the cells of a row apart, and code as code", () => {
    const blocks: Block[] = [
      { type: "table", header: false, rows: [[[{ text: "Cell a" }], [{ text: "Cell b" }]]] },
      { type: "code", text: "x = 1" },
    ];
    const fragment = fragmentOf(toEditor({ blocks }).slice(0, 2));
    const copied = `<table data-slate-fragment="${fragment}"><tr><td>Cell a</td><td>Cell b</td></tr></table><pre>x = 1</pre>`;
    expect(paste(copied).blocks).toEqual(blocks);
  });

  const REFERENCE = "0b9d5c52-2a4e-4b57-8f0e-1c9f6f0f7a10";
  const cited: Block[] = [
    {
      type: "table",
      header: false,
      rows: [[[{ text: "Hours" }], [{ text: "(Hale)", reference: REFERENCE }]]],
    },
  ];
  const drawn = '<span data-slate-inline="true" data-slate-void="true">(Hale)</span>';

  it("keeps a row copied from a table, which the browser gives without the table", () => {
    const fragment = fragmentOf(toEditor({ blocks: cited }).slice(0, 1));
    const copied = `<tr data-slate-fragment="${fragment}"><td>Hours</td><td>${drawn}</td></tr>`;
    expect(paste(copied).blocks).toEqual(cited);
  });

  it.each([
    ["taken out", "", "As say."],
    ["added", drawn + drawn, "As (Hale)(Hale) say."],
  ])("pastes what another page holds where a citation was %s", (_, held, text) => {
    const blocks: Block[] = [
      {
        type: "paragraph",
        runs: [{ text: "As " }, { text: "(Hale)", reference: REFERENCE }, { text: "say." }],
      },
    ];
    const fragment = fragmentOf(toEditor({ blocks }));
    const pasted = paste(
      line(`As ${held}${held === "" ? "" : " "}say.`, ` data-slate-fragment="${fragment}"`),
    );
    expect(pasted.blocks).toEqual([{ type: "paragraph", runs: [{ text }] }]);
  });

  it("puts another editor's words in the cell they are pasted into", () => {
    const pasted = paste(line("Two.", `${OTHERS} data-slate-fragment="JTVCJTVE"`), {
      into: [{ type: "table", header: false, rows: [[[{ text: "One." }], [{ text: "Side" }]]] }],
      at: [0, 0, 0],
    });
    expect(pasted.blocks).toMatchObject([
      { type: "table", rows: [[[{ text: "One.Two." }], [{ text: "Side" }]]] },
    ]);
  });

  const empty = [{ text: "" }];

  it.each<[string, string]>([
    ["cut short", fragmentOf([{ type: "p", children: [{ text: "Lost" }] }]).slice(0, 21)],
    ["not written in base64", "%%%"],
    ["not a list", fragmentOf({ type: "p", children: empty })],
    ["empty", fragmentOf([])],
    [
      "a reference whose words link to a script",
      fragmentOf(
        inP({
          type: "reference",
          reference: "0b9d5c52-2a4e-4b57-8f0e-1c9f6f0f7a10",
          runs: [
            {
              text: "(Hale)",
              reference: "0b9d5c52-2a4e-4b57-8f0e-1c9f6f0f7a10",
              link: "javascript:alert(1)",
            },
          ],
          children: empty,
        }),
      ),
    ],
    ["a reference without its words", fragmentOf(inP({ type: "reference", children: empty }))],
    ["a link without an address", fragmentOf(inP({ type: "a", children: [{ text: "x" }] }))],
    [
      "a link that runs a script",
      fragmentOf(inP({ type: "a", url: "javascript:alert(1)", children: [{ text: "x" }] })),
    ],
    ["a formula without its TeX", fragmentOf([{ type: "math", children: empty }])],
    ["a reference list without entries", fragmentOf([{ type: "bibliography", children: empty }])],
    [
      "a reference list of something else",
      fragmentOf([{ type: "bibliography", entries: [{ no: 1 }], children: empty }]),
    ],
    ["a citation of nothing", fragmentOf(inP({ text: "x", citation: { chunk_id: "1" } }))],
    ["a block of no kind", fragmentOf([{ type: "evil", children: [{ text: "x" }] }])],
  ])("pastes the words where the fragment is %s, from either format", (_, fragment) => {
    const words = [{ type: "paragraph", runs: [{ text: "Words." }] }];
    expect(paste(line("Words.", `${OURS} data-slate-fragment="${fragment}"`)).blocks).toEqual(
      words,
    );
    expect(paste("<p>Words.</p>", { own: fragment }).blocks).toEqual(words);
  });
});
