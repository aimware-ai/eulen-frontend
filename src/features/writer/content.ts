import { z } from "../../lib/api/zod";
import { type ContentProblem, type Kind, stableJson, unsetOrFalse } from "./kinds";

/**
 * A Writer document's content, as `eulen-backend` stores and validates it
 * (`eulen/workspace/writer_content.py`; 31-writer-architecture.md §6): a flat list of typed blocks,
 * never HTML. A paragraph, a list item and a table's cell are runs of text, each run bold, italic, cited
 * or linked as a whole, or a formula, or a citation of one of the student's references. This module is
 * the one translation between that model and the editor's tree, in both directions, so what the student
 * sees is exactly what is saved, and nothing the editor cannot show is lost on the way back.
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
  /** Whether `text` is a formula's TeX, without delimiters. */
  math: z.boolean().optional(),
  /** The Library item `text` cites, written in the document's citation style. */
  reference: z.uuid().nullable().optional(),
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
const tableSchema = z.object({
  type: z.literal("table"),
  /** Whether the first row heads the columns; it does unless the content says not. */
  header: z.boolean().optional(),
  rows: z
    .array(z.array(z.array(runSchema)).min(1))
    .min(1)
    .refine((rows) => rows.every((row) => row.length === rows[0]?.length), "rows of one width"),
});
const codeSchema = z.object({
  type: z.literal("code"),
  language: z.string().nullable().optional(),
  text: z.string(),
});
const mathSchema = z.object({ type: z.literal("math"), tex: z.string() });
export const entrySchema = z.object({
  reference: z.uuid(),
  runs: z.array(runSchema).min(1),
  /** Listed by the student, so it stays though nothing cites it. */
  listed: z.boolean().optional(),
});
const bibliographySchema = z.object({
  type: z.literal("bibliography"),
  entries: z.array(entrySchema).default([]),
});

export type HeadingBlock = z.output<typeof headingSchema>;
export type ParagraphBlock = z.output<typeof paragraphSchema>;
export type ListBlock = z.output<typeof listSchema>;
export type DiagramBlock = z.output<typeof diagramSchema>;
export type TableBlock = z.output<typeof tableSchema>;
export type CodeBlock = z.output<typeof codeSchema>;
export type MathBlock = z.output<typeof mathSchema>;
export type BibliographyEntry = z.output<typeof entrySchema>;
export type BibliographyBlock = z.output<typeof bibliographySchema>;
/**
 * A block of a kind this app does not know, kept exactly as the backend sent it: shown as a part that
 * can't be shown here, and saved back unchanged, so a newer backend's content is never lost by an older
 * client.
 */
export interface OtherBlock {
  type: string;
  [key: string]: unknown;
}
export type Block =
  | HeadingBlock
  | ParagraphBlock
  | ListBlock
  | DiagramBlock
  | TableBlock
  | CodeBlock
  | MathBlock
  | BibliographyBlock
  | OtherBlock;

const KNOWN = [
  "heading",
  "paragraph",
  "bullet_list",
  "numbered_list",
  "diagram",
  "table",
  "code",
  "math",
  "bibliography",
];

export const otherSchema = z
  .looseObject({ type: z.string() })
  .refine((block) => !KNOWN.includes(block.type), "a known block in the wrong shape");

const blockSchema = z.union([
  headingSchema,
  paragraphSchema,
  listSchema,
  diagramSchema,
  tableSchema,
  codeSchema,
  mathSchema,
  bibliographySchema,
  otherSchema,
]);

/** `DocContent`. */
export const docContentSchema = z.object({
  blocks: z.array(blockSchema),
  citation_style: z.string().nullable().optional(),
});
export type DocContent = {
  blocks: Block[];
  /** The style its references are written in; absent where it cites none. */
  citation_style?: string | null | undefined;
};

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
export function isTable(block: Block): block is TableBlock {
  return block.type === "table";
}
export function isCode(block: Block): block is CodeBlock {
  return block.type === "code";
}
export function isMath(block: Block): block is MathBlock {
  return block.type === "math";
}
export function isBibliography(block: Block): block is BibliographyBlock {
  return block.type === "bibliography";
}

/** The backend's structural bounds (`writer_content.py`), which a save is held to before it is sent. */
export const LIMITS = {
  blocks: 2_000,
  headingText: 500,
  paragraphRuns: 200,
  listItems: 200,
  runText: 20_000,
  tableRows: 200,
  tableColumns: 20,
  codeText: 20_000,
  formula: 2_000,
  references: 300,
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
/** A formula in a sentence: its run, kept whole, since its TeX is edited in its dialog. */
export type FormulaElement = { type: "formula"; run: Run; children: [EditorText] };
/** A citation of a reference: the runs its style writes it in, changed only by writing it again. */
export type ReferenceElement = {
  type: "reference";
  reference: string;
  runs: Run[];
  /** The style `runs` are written in: the text carries it, so undoing a change of style undoes it whole. */
  style?: string;
  children: [EditorText];
};
export type Inline = EditorText | LinkElement | FormulaElement | ReferenceElement;
export type CellElement = { type: "td"; children: Inline[] };
export type RowElement = { type: "tr"; children: CellElement[] };
export type TableElement = { type: "table"; header: boolean; children: RowElement[] };
export type CodeElement = { type: "code"; language?: string; children: EditorText[] };
export type MathElement = { type: "math"; tex: string; children: [EditorText] };
export type BibliographyElement = {
  type: "bibliography";
  entries: BibliographyEntry[];
  style?: string;
  children: [EditorText];
};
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
  | TextBlockElement
  | HeadingElement
  | ListElement
  | DiagramElement
  | TableElement
  | CodeElement
  | MathElement
  | BibliographyElement
  | OtherElement;
export type EditorValue = EditorBlock[];

export const HEADING_TYPES = ["h1", "h2", "h3"] as const;

function textOf(run: Run): EditorText {
  const text: EditorText = { text: run.text };
  if (run.bold === true) text.bold = true;
  if (run.italic === true) text.italic = true;
  if (run.citation) text.citation = run.citation;
  return text;
}

/**
 * A run of blocks' text as the editor's inline content: linked runs inside a link, a formula and a
 * citation of a reference each one thing the caret steps over. A citation written in several runs (an
 * italic title inside it) is one.
 */
function inlinesOf(runs: readonly Run[], style?: string): Inline[] {
  const inlines: Inline[] = [];
  for (const run of runs) {
    if (run.reference) {
      const last = inlines.at(-1);
      if (last !== undefined && "runs" in last && last.reference === run.reference) {
        last.runs.push(run);
      } else {
        inlines.push({
          type: "reference",
          reference: run.reference,
          runs: [run],
          ...(style === undefined ? {} : { style }),
          children: [{ text: "" }],
        });
      }
      continue;
    }
    if (run.math === true) {
      inlines.push({ type: "formula", run, children: [{ text: "" }] });
      continue;
    }
    const link = run.link ?? null;
    if (link === null) {
      inlines.push(textOf(run));
      continue;
    }
    const last = inlines.at(-1);
    if (last !== undefined && "url" in last && last.url === link) last.children.push(textOf(run));
    else inlines.push({ type: "a", url: link, children: [textOf(run)] });
  }
  return inlines.length === 0 ? [{ text: "" }] : inlines;
}

function emptyParagraph(): TextBlockElement {
  return { type: "p", children: [{ text: "" }] };
}

/** Blocks nothing can be typed after from inside: one that ends a document is followed by a paragraph. */
export const ENDS_CLOSED: ReadonlySet<string> = new Set([
  "table",
  "code",
  "math",
  "diagram",
  "bibliography",
  "other",
]);

/** Whether an element is part of a line of text rather than a block of its own. */
export function isInline(type: string): boolean {
  return type === "a" || type === "formula" || type === "reference";
}

/**
 * The editor's tree for a document's content. An empty document is one empty paragraph to type in, and
 * one that ends in a table or the like has an empty paragraph after it, which is not saved.
 */
export function toEditor(content: DocContent): EditorValue {
  const style = content.citation_style ?? undefined;
  const value: EditorValue = content.blocks.map((block): EditorBlock => {
    if (isHeading(block)) {
      return { type: HEADING_TYPES[block.level - 1] ?? "h3", children: [{ text: block.text }] };
    }
    if (isParagraph(block)) return { type: "p", children: inlinesOf(block.runs, style) };
    if (isList(block)) {
      return {
        type: block.type === "bullet_list" ? "ul" : "ol",
        ...(block.start === undefined ? {} : { start: block.start }),
        children: (block.items.length === 0 ? [[]] : block.items).map((item) => ({
          type: "li",
          children: inlinesOf(item, style),
        })),
      };
    }
    if (isDiagram(block)) {
      return { type: "diagram", format: block.format, spec: block.spec, children: [{ text: "" }] };
    }
    if (isTable(block)) {
      return {
        type: "table",
        header: block.header ?? true,
        children: block.rows.map((row) => ({
          type: "tr",
          children: row.map((cell) => ({ type: "td", children: inlinesOf(cell, style) })),
        })),
      };
    }
    if (isCode(block)) {
      return {
        type: "code",
        ...(block.language ? { language: block.language } : {}),
        children: [{ text: block.text }],
      };
    }
    if (isMath(block)) return { type: "math", tex: block.tex, children: [{ text: "" }] };
    if (isBibliography(block)) {
      return {
        type: "bibliography",
        entries: block.entries,
        ...(style === undefined ? {} : { style }),
        children: [{ text: "" }],
      };
    }
    return { type: "other", block, children: [{ text: "" }] };
  });
  const last = value.at(-1);
  if (last !== undefined && ENDS_CLOSED.has(last.type)) value.push(emptyParagraph());
  return value.length === 0 ? [emptyParagraph()] : value;
}

function sameMarks(a: Run, b: Run): boolean {
  return (
    (a.bold ?? false) === (b.bold ?? false) &&
    (a.italic ?? false) === (b.italic ?? false) &&
    (a.link ?? null) === (b.link ?? null) &&
    a.math !== true &&
    b.math !== true &&
    !a.reference &&
    !b.reference &&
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
    // A copy: a formula's run is the editor's own.
    else runs.push({ ...run });
  };
  for (const child of children) {
    if ("url" in child) for (const text of child.children) add(runOf(text, child.url));
    else if ("runs" in child) runs.push(...child.runs);
    else if ("run" in child) add(child.run);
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

/** Inline content's words: a formula's are its TeX, a citation's what its style wrote. */
export function plain(children: readonly Inline[]): string {
  return children
    .map((child) => {
      if ("text" in child) return child.text;
      if ("url" in child) return child.children.map((text) => text.text).join("");
      if ("runs" in child) return child.runs.map((run) => run.text).join("");
      return child.run.text;
    })
    .join("");
}

function isEmptyParagraph(block: EditorBlock): boolean {
  return block.type === "p" && plain(block.children) === "";
}

/** Whether the last paragraph is the one kept after a table or the like, still empty and not saved. */
export function hasSpare(value: EditorValue): boolean {
  const last = value.at(-1);
  const before = value.at(-2);
  return (
    last !== undefined &&
    before !== undefined &&
    isEmptyParagraph(last) &&
    ENDS_CLOSED.has(before.type)
  );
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
  for (const element of hasSpare(value) ? value.slice(0, -1) : value) {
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
      case "table":
        blocks.push({
          type: "table",
          header: element.header,
          rows: element.children.map((row) =>
            row.children.map((cell) => (plain(cell.children) === "" ? [] : runsOf(cell.children))),
          ),
        });
        break;
      case "code":
        blocks.push({
          type: "code",
          ...(element.language === undefined ? {} : { language: element.language }),
          text: element.children.map((text) => text.text).join(""),
        });
        break;
      case "math":
        blocks.push({ type: "math", tex: element.tex });
        break;
      case "bibliography":
        blocks.push({ type: "bibliography", entries: element.entries });
        break;
      case "other":
        blocks.push(element.block);
        break;
    }
  }
  const style = styleIn(value);
  return style === undefined ? { blocks } : { blocks, citation_style: style };
}

/** The style the document's references are written in: the first one's, as they are written together. */
function styleIn(value: EditorValue): string | undefined {
  for (const block of value) {
    const lines =
      block.type === "p" || block.type === "li"
        ? [block.children]
        : block.type === "ul" || block.type === "ol"
          ? block.children.map((item) => item.children)
          : block.type === "table"
            ? block.children.flatMap((row) => row.children.map((cell) => cell.children))
            : [];
    for (const line of lines) {
      for (const inline of line) {
        if ("runs" in inline && inline.style !== undefined) return inline.style;
      }
    }
  }
  const list = value.find((block) => block.type === "bibliography");
  return list?.type === "bibliography" ? list.style : undefined;
}

export type { ContentProblem } from "./kinds";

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
    if (isTable(block)) {
      if (
        block.rows.length > LIMITS.tableRows ||
        (block.rows[0]?.length ?? 0) > LIMITS.tableColumns
      ) {
        return { kind: "tableTooLarge", position: index + 1 };
      }
      if (block.rows.some((row) => row.some((cell) => cell.length > LIMITS.paragraphRuns))) {
        return { kind: "paragraphTooComplex", position: index + 1 };
      }
    }
    if (isCode(block) && Array.from(block.text).length > LIMITS.codeText) {
      return { kind: "codeTooLong", position: index + 1 };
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
  if (isTable(block)) {
    return block.rows
      .map((row) => row.map((cell) => cell.map((run) => run.text).join("")).join("\t"))
      .join("\n");
  }
  if (isCode(block)) return block.text;
  if (isMath(block)) return block.tex;
  if (isBibliography(block)) {
    return block.entries.map((entry) => entry.runs.map((run) => run.text).join("")).join("\n");
  }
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
    return stableJson(rest, unsetOrFalse);
  }
  if (isTable(block)) {
    // A table has a header row unless it says not, and an empty cell is empty however it is written.
    const rows = block.rows.map((row) =>
      row.map((cell) => (cell.every((run) => run.text === "") ? [] : cell)),
    );
    return stableJson({ type: "table", plain: block.header === false, rows }, unsetOrFalse);
  }
  return stableJson(block, unsetOrFalse);
}

/** Whether two contents are the same document, by value. */
export function sameContent(a: DocContent, b: DocContent): boolean {
  return (
    (a.citation_style ?? null) === (b.citation_style ?? null) &&
    a.blocks.length === b.blocks.length &&
    a.blocks.every((block, index) => {
      const other = b.blocks[index];
      return other !== undefined && blockKey(block) === blockKey(other);
    })
  );
}

/** A `doc` as the screens the three kinds share see it (`kinds.ts`): its units are its blocks. */
export const DOC_KIND: Kind<DocContent, Block> = {
  kind: "doc",
  parse: (raw) => {
    const parsed = docContentSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  },
  problem: contentProblem,
  same: sameContent,
  units: (content) => content.blocks,
  key: blockKey,
  fromUnits: (units, of) => ({ ...of, blocks: [...units] }),
};
