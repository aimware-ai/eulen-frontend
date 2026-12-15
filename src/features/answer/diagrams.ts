import type { Code, Nodes } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";

/**
 * Which diagram block of an answer a fenced block is. `MessageResponse.diagrams` judges the answer's
 * diagram blocks by `ordinal`, counting only blocks whose fence language marks a diagram, in document
 * order (`eulen-backend` `eulen/services/diagrams.py`, `inline_diagrams`). The renderer meets each
 * block on its own, so the answer is read once, as the backend reads it (CommonMark, fences nested in
 * lists and quotes included), to number its diagram blocks.
 */

export interface DiagramBlock {
  /** The format the fence language names (`mermaid`, `chart`). */
  format: string;
  spec: string;
}

function collect(node: Nodes, found: Code[]): void {
  if (node.type === "code") {
    found.push(node);
    return;
  }
  if ("children" in node) for (const child of node.children) collect(child, found);
}

/** The format a fence language names, compared as the backend compares it, or `null` for code. */
export function diagramFormat(
  language: string | null | undefined,
  fenceLanguages: Readonly<Record<string, string>>,
): string | null {
  if (!language) return null;
  return fenceLanguages[language.toLowerCase()] ?? null;
}

/** The answer's diagram blocks, in the order the backend numbers them. */
export function diagramBlocks(
  markdown: string,
  fenceLanguages: Readonly<Record<string, string>>,
): DiagramBlock[] {
  if (!markdown.includes("```") && !markdown.includes("~~~")) return [];
  const found: Code[] = [];
  collect(fromMarkdown(markdown), found);
  const blocks: DiagramBlock[] = [];
  for (const code of found) {
    const format = diagramFormat(code.lang, fenceLanguages);
    if (format !== null) blocks.push({ format, spec: code.value });
  }
  return blocks;
}

/**
 * The ordinal of the block holding `spec` in `format`: the first such block, since blocks with the
 * same specification are judged alike. `null` where none matches, and the block is shown as code.
 */
export function diagramOrdinal(
  blocks: readonly DiagramBlock[],
  format: string,
  spec: string,
): number | null {
  const ordinal = blocks.findIndex((block) => block.format === format && block.spec === spec);
  return ordinal === -1 ? null : ordinal;
}
