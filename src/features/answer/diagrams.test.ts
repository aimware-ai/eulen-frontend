import { describe, expect, it } from "vitest";
import { diagramBlocks, diagramFormat, diagramOrdinal } from "./diagrams";

const FENCES = { mermaid: "mermaid", chart: "chart" };

describe("diagram blocks", () => {
  it("numbers only blocks fenced as diagrams, in document order, nested ones included", () => {
    const markdown = [
      "```python",
      "print(1)",
      "```",
      "",
      "```Mermaid",
      "graph TD; A-->B",
      "```",
      "",
      "- In a list:",
      "",
      "  ```chart",
      '  {"type": "bar"}',
      "  ```",
      "",
      "> ```mermaid",
      "> graph LR; C-->D",
      "> ```",
      "",
      "    indented code is not fenced",
    ].join("\n");
    const blocks = diagramBlocks(markdown, FENCES);
    expect(blocks).toEqual([
      { format: "mermaid", spec: "graph TD; A-->B" },
      { format: "chart", spec: '{"type": "bar"}' },
      { format: "mermaid", spec: "graph LR; C-->D" },
    ]);
    expect(diagramOrdinal(blocks, "chart", '{"type": "bar"}')).toBe(1);
    expect(diagramOrdinal(blocks, "mermaid", "graph LR; C-->D")).toBe(2);
    expect(diagramOrdinal(blocks, "mermaid", "graph XX")).toBeNull();
  });

  it("reads a fence language as the backend does: its first word, in any case", () => {
    expect(diagramFormat("MERMAID", FENCES)).toBe("mermaid");
    expect(diagramFormat("python", FENCES)).toBeNull();
    expect(diagramFormat(null, FENCES)).toBeNull();
  });

  it("finds nothing in an answer without a fence", () => {
    expect(diagramBlocks("Just words.", FENCES)).toEqual([]);
  });
});
