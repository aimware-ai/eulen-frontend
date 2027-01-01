import { act, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { z } from "../../lib/api/zod";
import { type ApiClient, ApiProvider, createQueryClient, type RequestOptions } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Citation, InlineDiagram } from "../conversation";
import { Answer } from "./Answer";
import type { AnswerProps } from "./types";

function inIntl(children: ReactNode, locale: "en" | "ar" = "en") {
  return <I18nProvider locale={locale}>{children}</I18nProvider>;
}

/** Renders an answer and waits for its renderer, which loads with its own chunk. */
async function renderAnswer(props: AnswerProps, locale: "en" | "ar" = "en") {
  const view = render(inIntl(<Answer {...props} />, locale));
  await waitFor(() => expect(view.container.querySelector(".eulen-answer-body")).not.toBeNull(), {
    timeout: LOAD,
  });
  return view;
}

/**
 * The renderer, its highlighter and its formula typesetter each load as their own chunk, the first
 * time a test needs them; under a full, parallel run that can take seconds.
 */
const LOAD = 10_000;
configure({ asyncUtilTimeout: LOAD });
vi.setConfig({ testTimeout: 3 * LOAD });

describe("the answer renderer", () => {
  it("shows the answer's words before its renderer has loaded, then renders its Markdown", async () => {
    const view = render(inIntl(<Answer content={"# Cells\n\nA **cell** divides."} />));
    expect(view.container.querySelector(".eulen-answer-plain")).not.toBeNull();
    expect(view.container.textContent).toContain("A **cell** divides.");
    await waitFor(
      () => expect(screen.getByRole("heading", { level: 1, name: "Cells" })).toBeTruthy(),
      { timeout: LOAD },
    );
    expect(view.container.querySelector("strong")?.textContent).toBe("cell");
    expect(view.container.querySelector(".eulen-answer-plain")).toBeNull();
  });

  it("marks itself busy only while it streams", async () => {
    const view = await renderAnswer({ content: "Partial", streaming: true });
    expect(view.container.firstElementChild?.getAttribute("aria-busy")).toBe("true");
    view.rerender(inIntl(<Answer content="Partial and done." />));
    expect(view.container.firstElementChild?.hasAttribute("aria-busy")).toBe(false);
  });
});

describe("safety", () => {
  /** Hostile content as a model could write it (CLAUDE.md §7.4): every line must come out inert. */
  const CORPUS = [
    "<script>window.pwned = 1</script>",
    '<img src="x" onerror="window.pwned = 1">',
    '<svg onload="window.pwned = 1"><circle r="1"/></svg>',
    '<iframe src="https://evil.example"></iframe>',
    "<style>body { display: none }</style>",
    '<a href="javascript:alert(1)">raw link</a>',
    '<div onclick="alert(1)" style="position:fixed">clickable</div>',
    '<form action="https://evil.example"><input name="q"><button>Go</button></form>',
    '<object data="x.swf"></object><embed src="x.swf">',
    '<math><mtext><table><mglyph><style><img src=x onerror="window.pwned=1"></style></mglyph></table></mtext></math>',
    "[md link](javascript:alert(1))",
    "[entity link](jav&#x61;script:alert(1))",
    "[data link](data:text/html,<script>alert(1)</script>)",
    "[relative](/settings) [fragment](#top) [phone](tel:+100) [protocol-relative](//evil.example)",
    "<javascript:alert(1)>",
    "![tracker](https://evil.example/pixel.png)",
    '<img src="https://evil.example/pixel.png" alt="raw picture">',
    "[safe](https://example.org/page) and <mailto:someone@example.org>",
    '<a id="user-content-x" name="root">clobber</a>',
  ].join("\n\n");

  it("renders hostile Markdown and HTML as inert elements, keeping only safe links", async () => {
    const view = await renderAnswer({ content: CORPUS });
    const root = view.container;
    const dangerous = ["script", "iframe", "style", "object", "embed", "form", "img", "svg"];
    expect(dangerous.filter((tag) => root.querySelector(tag) !== null)).toEqual([]);
    // GitHub's safe set keeps only a task list's checkbox, disabled, from any `input`.
    for (const input of root.querySelectorAll("input")) {
      expect(input.getAttribute("type")).toBe("checkbox");
      expect(input.hasAttribute("disabled")).toBe(true);
    }
    const handlers: string[] = [];
    const styled: string[] = [];
    for (const element of root.querySelectorAll("*")) {
      for (const attribute of element.attributes) {
        if (/^on/i.test(attribute.name)) handlers.push(`${element.tagName} ${attribute.name}`);
      }
      // Only the renderer's own token colors carry a style; an answer's never does.
      if (element.hasAttribute("style") && element.closest(".eulen-answer-code") === null) {
        styled.push(element.tagName);
      }
    }
    expect(handlers).toEqual([]);
    expect(styled).toEqual([]);
    const hrefs = [...root.querySelectorAll("a")].map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(["https://example.org/page", "mailto:someone@example.org"]);
    for (const link of root.querySelectorAll("a")) {
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer nofollow");
    }
    // Refused links and pictures keep their words, so nothing the answer said disappears.
    for (const words of ["md link", "relative", "fragment", "phone", "tracker", "raw picture"]) {
      expect(root.textContent).toContain(words);
    }
    expect(Reflect.get(window, "pwned")).toBeUndefined();
  });
});

describe("streaming", () => {
  it("shows unfinished Markdown as it will end, and never as raw syntax", async () => {
    const view = await renderAnswer({ content: "Some **bold wor", streaming: true });
    expect(view.container.querySelector("strong")?.textContent).toBe("bold wor");
    expect(view.container.textContent).not.toContain("**");
  });

  it("shows a code block whose fence is still open as code, and keeps growing it", async () => {
    const view = await renderAnswer({ content: "```python\nprint(1)", streaming: true });
    await waitFor(() =>
      expect(view.container.querySelector("pre code")?.textContent).toBe("print(1)"),
    );
    view.rerender(inIntl(<Answer content={"```python\nprint(1)\nprint(2)"} streaming />));
    await waitFor(() =>
      expect(view.container.querySelector("pre code")?.textContent).toBe("print(1)\nprint(2)"),
    );
  });

  it("renders a half-written table without failing, and the whole one once it has arrived", async () => {
    const view = await renderAnswer({ content: "| A | B |\n| --- | -", streaming: true });
    expect(view.container.textContent).toContain("A");
    view.rerender(inIntl(<Answer content={"| A | B |\n| --- | ---: |\n| 1 | 2 |"} />));
    await waitFor(() => expect(view.container.querySelectorAll("td")).toHaveLength(2));
    // A right-aligned column is aligned to the end, whichever the direction.
    expect(view.container.querySelectorAll("td")[1]?.getAttribute("data-align")).toBe("end");
  });
});

describe("direction", () => {
  it("lets each block take its own direction, and keeps code and formulas left to right", async () => {
    const view = await renderAnswer(
      {
        content: [
          "الخلية هي **وحدة** الحياة.",
          "",
          "An English paragraph.",
          "",
          "- بند أول",
          "- second item",
          "",
          // Another bullet starts another list (CommonMark).
          "* First item",
          "* البند الثاني",
          "",
          "| المحور | Axis |",
          "| --- | --- |",
          "| الفكر | Thought |",
          "",
          "استخدم `print()` هنا.",
          "",
          "```js",
          "const x = 1;",
          "```",
        ].join("\n"),
      },
      "ar",
    );
    const root = view.container;
    // A block of text resolves its own direction.
    const texts = [...root.querySelectorAll("p, th, td")];
    expect(texts.length).toBeGreaterThan(5);
    expect(texts.filter((block) => block.getAttribute("dir") !== "auto")).toEqual([]);
    // A block of blocks takes its first strong letter's: dir="auto" would skip children that resolve
    // their own, and fall back to left to right. Its items follow it, markers on its side.
    expect([...root.querySelectorAll("ul")].map((list) => list.getAttribute("dir"))).toEqual([
      "rtl",
      "ltr",
    ]);
    expect([...root.querySelectorAll("li")].filter((item) => item.hasAttribute("dir"))).toEqual([]);
    expect(root.querySelector("table")?.getAttribute("dir")).toBe("rtl");
    expect(root.querySelector(".eulen-answer-inline-code")?.getAttribute("dir")).toBe("ltr");
    expect(root.querySelector(".eulen-answer-code")?.getAttribute("dir")).toBe("ltr");
    // The interface around it stays in the interface's language: the copy control is in Arabic.
    expect(within(root).getByRole("button", { name: "نسخ الكود" })).toBeTruthy();
  });
});

describe("code", () => {
  it("highlights a known language and copies the code as written", async () => {
    const written: string[] = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: (text: string) => Promise.resolve(void written.push(text)) },
    });
    const view = await renderAnswer({ content: "```ts\nconst answer = 42;\n```" });
    await waitFor(() =>
      expect(view.container.querySelector("pre [data-strong]")?.textContent).toBe("const"),
    );
    expect(view.container.querySelector(".eulen-answer-code-language")?.textContent).toBe("ts");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
      await Promise.resolve();
    });
    expect(written).toEqual(["const answer = 42;"]);
    expect(screen.getByRole("button", { name: "Code copied" })).toBeTruthy();
  });
});

describe("formulas", () => {
  it("typesets a formula in brackets as it does one in dollars", async () => {
    const view = await renderAnswer({
      content: String.raw`Take \(x^2\), so` + "\n\n\\[\ny = 1\n\\]\n\nand on.",
    });
    await waitFor(() => expect(view.container.querySelectorAll(".katex math")).toHaveLength(2));
    expect(view.container.querySelectorAll(".katex-display")).toHaveLength(1);
    expect(view.container.textContent).toContain("and on.");
  });

  it("typesets $$…$$ with KaTeX, left to right, and leaves single dollars as text", async () => {
    const view = await renderAnswer({ content: "It costs $5 and $10.\n\n$$x^2 + 1$$" });
    await waitFor(() => expect(view.container.querySelector(".katex")).not.toBeNull());
    expect(view.container.querySelector(".katex math")).not.toBeNull();
    expect(view.container.textContent).toContain("It costs $5 and $10.");
  });

  it("shows a formula KaTeX cannot read as its TeX, without KaTeX's English explanation", async () => {
    const view = await renderAnswer({ content: "$$\\frac{1}{$$" });
    await waitFor(() =>
      expect(view.container.querySelector(".eulen-answer-math-error")).not.toBeNull(),
    );
    expect(view.container.querySelector("[title]")).toBeNull();
  });
});

/** A value isolated in a sentence (FSI … PDI), so either direction reads it in order. */
function isolate(value: string): string {
  return `${String.fromCodePoint(0x2068)}${value}${String.fromCodePoint(0x2069)}`;
}

const CITED: Citation = {
  id: "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01",
  quote: "the cell divides into two",
  document_title: "Cell Biology",
  page: 14,
  bbox: null,
  char_start: 10,
  char_end: 35,
  source_retracted: false,
};

describe("citations", () => {
  it("says beside a retracted paper that it was retracted", async () => {
    const content = "Cells divide [1, p. 14].";
    const start = content.indexOf("[1, p. 14]");
    await renderAnswer({
      content,
      citations: [{ ...CITED, source_retracted: true }],
      citationMarkers: [{ start, end: start + "[1, p. 14]".length, citation_ids: [CITED.id] }],
    });
    fireEvent.click(await screen.findByRole("button", { name: /Cell Biology/ }));
    expect(await screen.findByText("Retracted paper")).toBeInTheDocument();
  });

  it("turns a resolved marker into a control that shows its verified source", async () => {
    const content = 'Mitosis means "the cell divides into two" [1, p. 14].';
    const start = content.indexOf("[1, p. 14]");
    const view = await renderAnswer({
      content,
      citations: [CITED],
      citationMarkers: [{ start, end: start + "[1, p. 14]".length, citation_ids: [CITED.id] }],
    });
    // The name starts with the marker's own words (WCAG 2.5.3); each value is isolated.
    const marker = within(view.container).getByRole("button", {
      name: `${isolate("[1, p. 14]")}, source: ${isolate("Cell Biology")}`,
    });
    expect(marker.textContent).toBe("[1, p. 14]");
    await act(async () => {
      fireEvent.click(marker);
      await Promise.resolve();
    });
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Cell Biology")).toBeTruthy();
    expect(within(dialog).getByText("Page 14")).toBeTruthy();
    expect(within(dialog).getByText("the cell divides into two")).toBeTruthy();
  });

  it("leaves an unresolved marker as the text it was written as", async () => {
    const view = await renderAnswer({ content: 'Said "x" [2].', citations: [CITED] });
    expect(within(view.container).queryByRole("button")).toBeNull();
    expect(view.container.textContent).toBe('Said "x" [2].');
  });
});

/** The client's contract for diagrams, answered from fixtures through each request's own schema. */
function diagramClient(preview: unknown) {
  const requests: string[] = [];
  const answers: Record<string, unknown> = {
    "GET /v1/capabilities/diagrams": {
      fence_languages: { mermaid: "mermaid", chart: "chart" },
      max_characters: 20_000,
      chart_kinds: ["bar", "line", "pie"],
      mermaid_kinds: ["flowchart"],
    },
    "POST /v1/diagrams/preview": preview,
  };
  const client: ApiClient = {
    request: <Schema extends z.ZodType>(options: RequestOptions<Schema>) => {
      requests.push(`${options.method} ${options.path}`);
      return Promise.resolve(options.schema.parse(answers[`${options.method} ${options.path}`]));
    },
    requestPage: () => Promise.reject(new Error("unused")),
    requestBytes: () => Promise.reject(new Error("No bytes here.")),
    upload: () => Promise.reject(new Error("No upload here.")),
    putToStorage: () => Promise.reject(new Error("unused")),
    readFromStorage: () => Promise.reject(new Error("unused")),
    readFileFromStorage: () => Promise.reject(new Error("unused")),
    stream: () => ({ close: () => undefined, lastEventId: null }),
    turnStream: () => {
      throw new Error("No turn here.");
    },
  };
  return { client, requests };
}

const PICTURES = {
  status: "valid",
  pictures: {
    width: 320,
    height: 180,
    light: "data:image/png;base64,bGlnaHQ=",
    dark: "data:image/png;base64,ZGFyaw==",
  },
};

const DIAGRAM = "Before.\n\n```mermaid\nflowchart TD; A-->B\n```\n\nAfter.";

async function renderDiagram(entries: InlineDiagram[], preview: unknown, streaming = false) {
  const { client, requests } = diagramClient(preview);
  const view = render(
    inIntl(
      <ApiProvider client={client} queryClient={createQueryClient()}>
        <Answer content={DIAGRAM} diagrams={entries} streaming={streaming} />
      </ApiProvider>,
    ),
  );
  await waitFor(() => expect(view.container.querySelector(".eulen-answer-body")).not.toBeNull());
  return { view, requests };
}

describe("diagrams", () => {
  it("shows a valid diagram as the server's two pictures, with its text one press away", async () => {
    const { view, requests } = await renderDiagram(
      [{ ordinal: 0, format: "mermaid", status: "valid", reason: null }],
      PICTURES,
    );
    await waitFor(() => expect(view.container.querySelectorAll("img")).toHaveLength(2));
    const [light, dark] = view.container.querySelectorAll("img");
    expect(light?.getAttribute("src")).toBe(PICTURES.pictures.light);
    expect(light?.getAttribute("data-scheme")).toBe("light");
    expect(dark?.getAttribute("src")).toBe(PICTURES.pictures.dark);
    expect(light?.getAttribute("alt")).toBe("Diagram");
    expect(light?.getAttribute("width")).toBe("320");
    expect(screen.getByText("Text version")).toBeTruthy();
    expect(view.container.querySelector("details pre code")?.textContent).toBe(
      "flowchart TD; A-->B",
    );
    expect(requests).toEqual(["GET /v1/capabilities/diagrams", "POST /v1/diagrams/preview"]);
  });

  it.each([
    ["the answer judged it invalid", "invalid"],
    ["its fence never closed", "incomplete"],
  ])("shows it as code, asking for no picture, when %s", async (_, status) => {
    const { view, requests } = await renderDiagram(
      [{ ordinal: 0, format: "mermaid", status, reason: null }],
      PICTURES,
    );
    await waitFor(() => expect(requests).toContain("GET /v1/capabilities/diagrams"));
    expect(view.container.querySelector("img")).toBeNull();
    expect(view.container.querySelector("pre code")?.textContent).toBe("flowchart TD; A-->B");
    expect(requests).not.toContain("POST /v1/diagrams/preview");
  });

  it("shows it as code when the server could not draw it just now", async () => {
    const { view, requests } = await renderDiagram(
      [{ ordinal: 0, format: "mermaid", status: "valid", reason: null }],
      { status: "valid", pictures: null, retry_after_seconds: null },
    );
    await waitFor(() => expect(requests).toContain("POST /v1/diagrams/preview"));
    expect(view.container.querySelector("img")).toBeNull();
    expect(view.container.querySelector("pre code")?.textContent).toBe("flowchart TD; A-->B");
  });

  it("asks nothing of the API for an answer the backend found no diagram in", async () => {
    const view = await renderAnswer({ content: DIAGRAM });
    expect(view.container.querySelector("pre code")?.textContent).toBe("flowchart TD; A-->B");
  });
});

describe("found in review", () => {
  it("keeps a formula's own sizes small, so it cannot paint a wall over the page", async () => {
    const view = await renderAnswer({
      content: String.raw`Take $$x \rule{100em}{100em} \kern{-50em} y$$ now.`,
    });
    await waitFor(() => expect(view.container.querySelector(".katex")).not.toBeNull());
    // KaTeX 0.18 prefixes its internal classes (`rule` is now `katex-rule`).
    const rule = view.container.querySelector<HTMLElement>(".katex .katex-rule");
    expect(rule).not.toBeNull();
    expect(rule?.style.borderRightWidth).toBe("10em");
    expect(rule?.style.borderTopWidth).toBe("10em");
  });

  it("titles footnotes in the interface's language, with no bare link back", async () => {
    const view = await renderAnswer({ content: "نص مع حاشية.[^1]\n\n[^1]: الحاشية نفسها." }, "ar");
    const section = view.container.querySelector("section");
    expect(section?.querySelector("h2")?.textContent).toBe("الحواشي");
    expect(view.container.textContent).not.toContain("Footnotes");
    expect(view.container.textContent).not.toContain("↩");
    expect(view.container.querySelectorAll("a")).toHaveLength(0);
  });

  it("cuts a bare address at the marker after it: the link keeps its address, the marker its source", async () => {
    const content = 'It says "the cell divides into two" see https://example.org/a[1] here.';
    const start = content.indexOf("[1]");
    const view = await renderAnswer({
      content,
      citations: [CITED],
      citationMarkers: [{ start, end: start + 3, citation_ids: [CITED.id] }],
    });
    const link = view.container.querySelector("a");
    expect(link?.getAttribute("href")).toBe("https://example.org/a");
    expect(link?.textContent).toBe("https://example.org/a");
    expect(within(view.container).getByRole("button").textContent).toBe("[1]");
  });

  it("puts a marker inside an attribute back as its own words", async () => {
    const content = '"the cell divides into two" [1] and <kbd title="see [1]">CI</kbd>.';
    const first = content.indexOf("[1]");
    const second = content.indexOf("[1]", first + 1);
    const view = await renderAnswer({
      content,
      citations: [CITED],
      citationMarkers: [
        { start: first, end: first + 3, citation_ids: [CITED.id] },
        { start: second, end: second + 3, citation_ids: [CITED.id] },
      ],
    });
    expect(view.container.querySelector("kbd")?.getAttribute("title")).toBe("see [1]");
  });

  it("keeps a growing code block highlighted from one update to the next", async () => {
    const view = await renderAnswer({ content: "```ts\nconst a = 1;", streaming: true });
    await waitFor(() =>
      expect(view.container.querySelector("pre [data-strong]")?.textContent).toBe("const"),
    );
    view.rerender(inIntl(<Answer content={"```ts\nconst a = 1;\nlet b = 2;"} streaming />));
    // No wait: once its grammar has loaded, a block is highlighted as it renders.
    expect(
      [...view.container.querySelectorAll("pre [data-strong]")].map((token) => token.textContent),
    ).toEqual(["const", "let"]);
  });
});
