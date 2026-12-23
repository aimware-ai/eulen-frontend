import type { Path, TElement } from "platejs";
import type { PlateEditor } from "platejs/react";
import type { CitationStyle } from "../library/api";
import { closedAt, typeOf } from "./closed";
import type {
  BibliographyElement,
  BibliographyEntry,
  EditorBlock,
  FormulaElement,
  MathElement,
  ReferenceElement,
} from "./content";
import { elementAs } from "./objects";
import { bibliographyAt } from "./references";
import { newTable } from "./tables";

/** Putting something new into a document (32-writer.md §5.7): where the caret is, or after its block. */

function put(editor: PlateEditor, block: EditorBlock): Path {
  const top = editor.selection?.anchor.path[0];
  const at = top ?? editor.children.length - 1;
  const current = editor.children[at];
  const empty = current !== undefined && typeOf(current) === "p" && editor.api.isEmpty([at]);
  const path = [empty ? at : at + 1];
  editor.tf.withoutNormalizing(() => {
    if (empty) editor.tf.removeNodes({ at: path });
    editor.tf.insertNodes(block, { at: path });
  });
  return path;
}

function typeAt(editor: PlateEditor, top: number): string | undefined {
  const node = editor.children[top];
  return node === undefined ? undefined : typeOf(node);
}

function enter(editor: PlateEditor, path: Path) {
  const start = editor.api.start(path);
  if (start !== undefined) editor.tf.select(start);
  editor.tf.focus();
}

export function insertTable(editor: PlateEditor) {
  enter(editor, put(editor, newTable()));
}

/** An empty block of code. */
export function insertCode(editor: PlateEditor) {
  enter(editor, put(editor, { type: "code", children: [{ text: "" }] }));
}

export interface FormulaDraft {
  tex: string;
  /** On a line of its own, rather than in the sentence. */
  display: boolean;
}

/** TeX as it is stored: without the delimiters it is often copied with. */
export function bareTex(typed: string): string {
  const tex = typed.trim();
  const match = /^(?:\$\$([\s\S]*)\$\$|\\\[([\s\S]*)\\\]|\\\(([\s\S]*)\\\)|\$([^$]*)\$)$/.exec(tex);
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? match?.[4] ?? tex).trim();
}

const inlineFormula = (tex: string): FormulaElement => ({
  type: "formula",
  run: { text: tex, math: true },
  children: [{ text: "" }],
});
const displayFormula = (tex: string): MathElement => ({
  type: "math",
  tex,
  children: [{ text: "" }],
});

/** After an inline thing just put in, so typing goes on. */
function stepPast(editor: PlateEditor) {
  editor.tf.move({ unit: "offset" });
  editor.tf.focus();
}

export function insertFormula(editor: PlateEditor, { tex, display }: FormulaDraft) {
  if (display) {
    const path = put(editor, displayFormula(tex));
    const next = editor.api.start([(path[0] ?? 0) + 1]);
    if (next !== undefined) editor.tf.select(next);
    editor.tf.focus();
    return;
  }
  editor.tf.insertNodes(inlineFormula(tex), { select: true });
  stepPast(editor);
}

/** Changes a formula in place: its TeX, and whether it stands on its own line. */
export function changeFormula(editor: PlateEditor, path: Path, { tex, display }: FormulaDraft) {
  const node = editor.api.node<TElement>(path)?.[0];
  if (node === undefined) return;
  const wasDisplay = typeOf(node) === "math";
  if (wasDisplay === display) {
    editor.tf.setNodes(display ? { tex } : { run: { text: tex, math: true } }, { at: path });
  } else {
    editor.tf.withoutNormalizing(() => {
      editor.tf.removeNodes({ at: path });
      if (display) {
        editor.tf.insertNodes(displayFormula(tex), { at: [(path[0] ?? 0) + 1] });
      } else {
        editor.tf.insertNodes(
          { type: "p", children: [{ text: "" }, inlineFormula(tex), { text: "" }] },
          { at: path },
        );
      }
    });
  }
  editor.tf.focus();
}

export function insertReference(
  editor: PlateEditor,
  reference: string,
  written: ReferenceElement["runs"],
  style: CitationStyle,
) {
  const element: ReferenceElement = {
    type: "reference",
    reference,
    runs: written,
    style,
    children: [{ text: "" }],
  };
  editor.tf.insertNodes(element, { select: true });
  stepPast(editor);
}

/** The bibliography, at the document's end under a heading of its own; the student may move either. */
export function insertBibliography(editor: PlateEditor, heading: string, style: CitationStyle) {
  if (bibliographyAt(editor) !== null) return;
  const last = editor.children.length - 1;
  const at = editor.api.isEmpty([last]) && typeAt(editor, last) === "p" ? last : last + 1;
  const bibliography: BibliographyElement = {
    type: "bibliography",
    entries: [],
    style,
    children: [{ text: "" }],
  };
  editor.tf.insertNodes([{ type: "h2", children: [{ text: heading }] }, bibliography], {
    at: [at],
  });
}

/** Lists a reference without citing it. */
export function listReference(editor: PlateEditor, entry: BibliographyEntry) {
  const at = bibliographyAt(editor);
  if (at === null) return;
  const node = editor.api.node<TElement>(at)?.[0];
  if (node === undefined) return;
  const held = elementAs<BibliographyElement>(node).entries;
  if (held.some((each) => each.reference === entry.reference)) return;
  editor.tf.setNodes({ entries: [...held, { ...entry, listed: true }] }, { at });
}

/** Whether the caret is in the first block, and that block is one nothing can be typed before. */
export function atClosedTop(editor: PlateEditor): boolean {
  const path = editor.selection?.anchor.path;
  const first = editor.children[0];
  if (path?.[0] !== 0 || first === undefined) return false;
  const type = typeOf(first);
  if (type === "table") return path[1] === 0;
  if (type === "code") return editor.api.isStart(editor.selection?.anchor, [0]);
  return type === "math" || type === "bibliography" || type === "diagram" || type === "other";
}

/** An empty paragraph before the document's first block, or after the block the caret is in. */
export function addParagraph(editor: PlateEditor, where: "first" | "after"): boolean {
  const top = editor.selection?.anchor.path[0];
  if (top === undefined) return false;
  if (where === "after" && closedAt(editor) === null && !isVoidBlock(editor, top)) return false;
  const at = [where === "first" ? 0 : top + 1];
  editor.tf.insertNodes({ type: "p", children: [{ text: "" }] }, { at });
  enter(editor, at);
  return true;
}

function isVoidBlock(editor: PlateEditor, top: number): boolean {
  const type = typeAt(editor, top);
  return type === "math" || type === "bibliography" || type === "diagram" || type === "other";
}

/** The formula the caret is on, if any. */
export function currentFormula(
  editor: PlateEditor,
): { element: FormulaElement | MathElement; path: Path } | null {
  if (editor.selection === null) return null;
  const entry = editor.api.above<TElement>({
    match: (node) => typeOf(node) === "formula" || typeOf(node) === "math",
  });
  if (entry === undefined) return null;
  return { element: elementAs<FormulaElement | MathElement>(entry[0]), path: entry[1] };
}
