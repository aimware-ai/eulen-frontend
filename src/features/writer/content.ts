import { z } from "../../lib/api/zod";

/**
 * A Writer document's content, as `eulen-backend` stores and validates it
 * (`eulen/workspace/writer_content.py`; 31-writer-architecture.md §6): a flat list of typed blocks,
 * never HTML. A paragraph and a list item are runs of text, each run bold, italic, cited or linked as a
 * whole. This module is the one translation between that model and the editor's tree, in both
 * directions, so what the student sees is exactly what is saved, and nothing the editor cannot show is
 * lost on the way back.
 */

/** `Citation`: the passage a run of text rests on, verified by the backend when it was written. */
export const citationSchema = z.object({
  chunk_id: z.uuid(),
  quote: z.string(),
  page: z.number().int().nullable().optional(),
});
export type Citation = z.output<typeof citationSchema>;

/** `Run`. Only what the content sets is present (`serialise` dumps `exclude_unset`). */
export const runSchema = z.object({
  text: z.string(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  citation: citationSchema.nullable().optional(),
  link: z.string().nullable().optional(),
});
export type Run = z.output<typeof runSchema>;

const headingSchema = z.object({
  type: z.literal("heading"),
  level: z.number().int().min(1).max(3),
  text: z.string(),
});
const paragraphSchema = z.object({ type: z.literal("paragraph"), runs: z.array(runSchema) });
const listSchema = z.object({
  type: z.enum(["bullet_list", "numbered_list"]),
  items: z.array(z.array(runSchema)),
  start: z.number().int().nonnegative().optional(),
});
const diagramSchema = z.object({
  type: z.literal("diagram"),
  format: z.string(),
  spec: z.string(),
});

export type HeadingBlock = z.output<typeof headingSchema>;
export type ParagraphBlock = z.output<typeof paragraphSchema>;
export type ListBlock = z.output<typeof listSchema>;
export type DiagramBlock = z.output<typeof diagramSchema>;
/**
 * A block of a kind this app does not know, kept exactly as the backend sent it: shown as a part that
 * can't be shown here, and saved back unchanged, so a newer backend's content is never lost by an older
 * client.
 */
export interface OtherBlock {
  type: string;
  [key: string]: unknown;
}
export type Block = HeadingBlock | ParagraphBlock | ListBlock | DiagramBlock | OtherBlock;

const KNOWN = ["heading", "paragraph", "bullet_list", "numbered_list", "diagram"];

const blockSchema = z.union([
  headingSchema,
  paragraphSchema,
  listSchema,
  diagramSchema,
  z
    .looseObject({ type: z.string() })
    .refine((block) => !KNOWN.includes(block.type), "a known block in the wrong shape"),
]);

/** `DocContent`. */
export const docContentSchema = z.object({ blocks: z.array(blockSchema) });
export type DocContent = { blocks: Block[] };

export function isHeading(block: Block): block is HeadingBlock {
  return block.type === "heading";
}
export function isParagraph(block: Block): block is ParagraphBlock {
  return block.type === "paragraph";
}
export function isList(block: Block): block is ListBlock {
  return block.type === "bullet_list" || block.type === "numbered_list";
}
export function isDiagram(block: Block): block is DiagramBlock {
  return block.type === "diagram";
}

/** The backend's structural bounds (`writer_content.py`), which a save is held to before it is sent. */
export const LIMITS = {
  blocks: 2_000,
  headingText: 500,
  paragraphRuns: 200,
  listItems: 200,
  runText: 20_000,
} as const;

// ---------------------------------------------------------------- The editor's tree ---

export type EditorText = {
  text: string;
  bold?: true;
  italic?: true;
  citation?: Citation;
};
export type LinkElement = {
  type: "a";
  url: string;
  children: EditorText[];
};
export type Inline = EditorText | LinkElement;
export type TextBlockElement = {
  type: "p" | "li";
  children: Inline[];
};
export type HeadingElement = {
  type: "h1" | "h2" | "h3";
  children: EditorText[];
};
export type ListElement = {
  type: "ul" | "ol";
  start?: number;
  children: TextBlockElement[];
};
export type DiagramElement = {
  type: "diagram";
  format: string;
  spec: string;
  children: [EditorText];
};
export type OtherElement = {
  type: "other";
  block: OtherBlock;
  children: [EditorText];
};
export type EditorBlock =
  TextBlockElement | HeadingElement | ListElement | DiagramElement | OtherElement;
export type EditorValue = EditorBlock[];

export const HEADING_TYPES = ["h1", "h2", "h3"] as const;

function textOf(run: Run): EditorText {
  const text: EditorText = { text: run.text };
  if (run.bold === true) text.bold = true;
  if (run.italic === true) text.italic = true;
  if (run.citation) text.citation = run.citation;
  return text;
}

/** A paragraph's or list item's runs as the editor's inline content: linked runs inside a link. */
function inlinesOf(runs: readonly Run[]): Inline[] {
  const inlines: Inline[] = [];
  for (const run of runs) {
    const link = run.link ?? null;
    if (link === null) {
      inlines.push(textOf(run));
      continue;
    }
    const last = inlines.at(-1);
    if (last !== undefined && "type" in last && last.url === link) last.children.push(textOf(run));
    else inlines.push({ type: "a", url: link, children: [textOf(run)] });
  }
  return inlines.length === 0 ? [{ text: "" }] : inlines;
}

function emptyParagraph(): TextBlockElement {
  return { type: "p", children: [{ text: "" }] };
}

/** The editor's tree for a document's content. An empty document is one empty paragraph to type in. */
export function toEditor(content: DocContent): EditorValue {
  const value: EditorValue = content.blocks.map((block): EditorBlock => {
    if (isHeading(block)) {
      return { type: HEADING_TYPES[block.level - 1] ?? "h3", children: [{ text: block.text }] };
    }
    if (isParagraph(block)) return { type: "p", children: inlinesOf(block.runs) };
    if (isList(block)) {
      return {
        type: block.type === "bullet_list" ? "ul" : "ol",
        ...(block.start === undefined ? {} : { start: block.start }),
        children: (block.items.length === 0 ? [[]] : block.items).map((item) => ({
          type: "li",
          children: inlinesOf(item),
        })),
      };
    }
    if (isDiagram(block)) {
      return { type: "diagram", format: block.format, spec: block.spec, children: [{ text: "" }] };
    }
    return { type: "other", block, children: [{ text: "" }] };
  });
  return value.length === 0 ? [emptyParagraph()] : value;
}

function sameMarks(a: Run, b: Run): boolean {
  return (
    (a.bold ?? false) === (b.bold ?? false) &&
    (a.italic ?? false) === (b.italic ?? false) &&
    (a.link ?? null) === (b.link ?? null) &&
    JSON.stringify(a.citation ?? null) === JSON.stringify(b.citation ?? null)
  );
}

function runOf(text: EditorText, link: string | null): Run {
  const run: Run = { text: text.text };
  if (text.bold === true) run.bold = true;
  if (text.italic === true) run.italic = true;
  if (text.citation !== undefined) run.citation = text.citation;
  if (link !== null) run.link = link;
  return run;
}

/**
 * Inline content as runs: neighbours with the same formatting joined, empty ones dropped, a run longer
 * than the backend's bound split into runs of the same formatting (lossless: the words and their
 * formatting are unchanged). A block with no text keeps one empty run, as the backend requires one.
 */
function runsOf(children: readonly Inline[]): Run[] {
  const runs: Run[] = [];
  const add = (run: Run) => {
    if (run.text === "") return;
    const last = runs.at(-1);
    if (last !== undefined && sameMarks(last, run)) last.text += run.text;
    else runs.push(run);
  };
  for (const child of children) {
    if ("type" in child) for (const text of child.children) add(runOf(text, child.url));
    else add(runOf(child, null));
  }
  const bounded = runs.flatMap((run) => {
    if (run.text.length <= LIMITS.runText) return [run];
    const pieces: Run[] = [];
    const characters = Array.from(run.text);
    for (let start = 0; start < characters.length; start += LIMITS.runText) {
      pieces.push({ ...run, text: characters.slice(start, start + LIMITS.runText).join("") });
    }
    return pieces;
  });
  return bounded.length === 0 ? [{ text: "" }] : bounded;
}

function plain(children: readonly Inline[]): string {
  return children
    .map((child) =>
      "type" in child ? child.children.map((text) => text.text).join("") : child.text,
    )
    .join("");
}

function isEmptyParagraph(block: EditorBlock): boolean {
  return block.type === "p" && plain(block.children) === "";
}

/**
 * A document's content from the editor's tree. A list longer than the backend's bound is split into
 * lists that continue its numbering (lossless). A document that is only an empty paragraph is an empty
 * document.
 */
export function fromEditor(value: EditorValue): DocContent {
  if (value.length === 1 && value[0] !== undefined && isEmptyParagraph(value[0])) {
    return { blocks: [] };
  }
  const blocks: Block[] = [];
  for (const element of value) {
    switch (element.type) {
      case "h1":
      case "h2":
      case "h3":
        blocks.push({
          type: "heading",
          level: HEADING_TYPES.indexOf(element.type) + 1,
          text: element.children.map((text) => text.text).join(""),
        });
        break;
      case "p":
      case "li":
        blocks.push({ type: "paragraph", runs: runsOf(element.children) });
        break;
      case "ul":
      case "ol": {
        const items = element.children.map((item) => runsOf(item.children));
        const type = element.type === "ul" ? "bullet_list" : "numbered_list";
        const first = element.start ?? 1;
        for (let index = 0; index < items.length; index += LIMITS.listItems) {
          const start = index === 0 ? element.start : first + index;
          blocks.push({
            type,
            items: items.slice(index, index + LIMITS.listItems),
            ...(start === undefined || type === "bullet_list" ? {} : { start }),
          });
        }
        break;
      }
      case "diagram":
        blocks.push({ type: "diagram", format: element.format, spec: element.spec });
        break;
      case "other":
        blocks.push(element.block);
        break;
    }
  }
  return { blocks };
}

/** What would stop the backend storing this content, said by where it is (1-based), before it is sent. */
export type ContentProblem =
  | { kind: "tooManyBlocks"; count: number }
  | { kind: "headingTooLong"; position: number }
  | { kind: "paragraphTooComplex"; position: number };

export function contentProblem(content: DocContent): ContentProblem | null {
  if (content.blocks.length > LIMITS.blocks) {
    return { kind: "tooManyBlocks", count: content.blocks.length };
  }
  for (const [index, block] of content.blocks.entries()) {
    if (isHeading(block) && Array.from(block.text).length > LIMITS.headingText) {
      return { kind: "headingTooLong", position: index + 1 };
    }
    if (isParagraph(block) && block.runs.length > LIMITS.paragraphRuns) {
      return { kind: "paragraphTooComplex", position: index + 1 };
    }
    if (isList(block) && block.items.some((item) => item.length > LIMITS.paragraphRuns)) {
      return { kind: "paragraphTooComplex", position: index + 1 };
    }
  }
  return null;
}

/** One block's words, for a word-level comparison and for naming it ("the paragraph that begins …"). */
export function blockText(block: Block): string {
  if (isHeading(block)) return block.text;
  if (isParagraph(block)) return block.runs.map((run) => run.text).join("");
  if (isList(block))
    return block.items.map((item) => item.map((run) => run.text).join("")).join("\n");
  if (isDiagram(block)) return block.spec;
  return "";
}

/**
 * A stable key for a block's value, for comparing two versions block by block: the same words and
 * formatting give the same key whatever order the JSON's keys arrived in, and a run left unset compares
 * equal to one set to its default.
 */
export function blockKey(block: Block): string {
  // A list's `start` of 1 is the default: a list that states it is the same list as one that does not.
  if (isList(block) && block.start === 1) {
    const { start: _default, ...rest } = block;
    return JSON.stringify(canonical(rest));
  }
  return JSON.stringify(canonical(block));
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value)
      .filter(([, entry]) => entry !== null && entry !== undefined && entry !== false)
      .toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, entry]) => [key, canonical(entry)] as const);
    return Object.fromEntries(entries);
  }
  return value;
}

/** Whether two contents are the same document, by value. */
export function sameContent(a: DocContent, b: DocContent): boolean {
  return (
    a.blocks.length === b.blocks.length &&
    a.blocks.every((block, index) => {
      const other = b.blocks[index];
      return other !== undefined && blockKey(block) === blockKey(other);
    })
  );
}
