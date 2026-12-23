import type { Path, TElement, TNode } from "platejs";
import type { PlateEditor } from "platejs/react";
import { type EditorValue, hasSpare, LIMITS } from "./content";

/**
 * The document's editing commands (32-writer.md §5.2), on Plate's editor: the text style of the blocks
 * in the selection, the two kinds of list, and links. Each keeps the tree inside the shape the backend
 * stores (`content.ts`): one level of list, links only around text, headings as plain text.
 */

export type BlockStyle = "p" | "h1" | "h2" | "h3";
export type ListType = "ul" | "ol";

const TEXT_BLOCKS = new Set(["p", "h1", "h2", "h3", "li"]);
const LISTS = new Set(["ul", "ol"]);

function typeOf(node: TNode): string | undefined {
  return "type" in node && typeof node.type === "string" ? node.type : undefined;
}

export function isTextBlock(node: TNode): node is TElement {
  const type = typeOf(node);
  return type !== undefined && TEXT_BLOCKS.has(type);
}

function isList(node: TNode): node is TElement {
  const type = typeOf(node);
  return type !== undefined && LISTS.has(type);
}

/** The text blocks the selection touches, deepest first match: paragraphs, headings and list items. */
function selectedTextBlocks(editor: PlateEditor): [TElement, Path][] {
  if (editor.selection === null) return [];
  return Array.from(
    editor.api.nodes<TElement>({ match: (node) => isTextBlock(node), mode: "lowest" }),
  );
}

/** What the toolbar shows for the selection: its blocks' style, or `li` inside a list. */
export function currentStyle(editor: PlateEditor): BlockStyle | "li" | null {
  const [first] = selectedTextBlocks(editor);
  if (first === undefined) return null;
  const type = typeOf(first[0]);
  return type === "li" || type === "p" || type === "h1" || type === "h2" || type === "h3"
    ? type
    : null;
}

/** The list the selection is in, when every block it touches is an item of the same kind of list. */
export function currentList(editor: PlateEditor): ListType | null {
  const blocks = selectedTextBlocks(editor);
  if (blocks.length === 0) return null;
  let found: ListType | null = null;
  for (const [node, path] of blocks) {
    if (typeOf(node) !== "li") return null;
    const parent = editor.api.parent<TElement>(path);
    const type = parent === undefined ? undefined : typeOf(parent[0]);
    if (type !== "ul" && type !== "ol") return null;
    if (found !== null && found !== type) return null;
    found = type;
  }
  return found;
}

/** Takes the selected list items out of their lists, as paragraphs. */
function liftItems(editor: PlateEditor) {
  editor.tf.liftNodes({ match: (node) => typeOf(node) === "li", mode: "lowest" });
  editor.tf.setNodes(
    { type: "p" },
    { match: (node, path) => path.length === 1 && typeOf(node) === "li" },
  );
}

/** Gives the selected blocks a text style. A list item given one leaves its list. */
export function setStyle(editor: PlateEditor, style: BlockStyle) {
  editor.tf.withoutNormalizing(() => {
    liftItems(editor);
    editor.tf.setNodes(
      { type: style },
      { match: (node, path) => path.length === 1 && isTextBlock(node) },
    );
  });
  editor.tf.focus();
}

/** Joins a list with the same kind of list just before or after it, so one list reads as one. */
function joinNeighbours(editor: PlateEditor, type: ListType) {
  const lists = Array.from(
    editor.api.nodes<TElement>({
      at: [],
      match: (node, path) => path.length === 1 && typeOf(node) === type,
    }),
  );
  // From the end, so each path is still right when it is used.
  for (const [, path] of lists.toReversed()) {
    const index = path[0];
    if (index === undefined || index === 0) continue;
    const previous = editor.children[index - 1];
    if (previous !== undefined && typeOf(previous) === type) editor.tf.mergeNodes({ at: path });
  }
}

/**
 * Makes the selected blocks a list of `type`, or, when they all already are one, paragraphs again: the
 * one control turns a list on and off, as in every word processor.
 */
export function toggleList(editor: PlateEditor, type: ListType) {
  const off = currentList(editor) === type;
  editor.tf.withoutNormalizing(() => {
    liftItems(editor);
    if (off) return;
    editor.tf.setNodes(
      { type: "li" },
      { match: (node, path) => path.length === 1 && isTextBlock(node) },
    );
    editor.tf.wrapNodes(
      { type, children: [] },
      { match: (node, path) => path.length === 1 && typeOf(node) === "li" },
    );
  });
  editor.tf.withoutNormalizing(() => joinNeighbours(editor, type));
  editor.tf.focus();
}

/** The link the selection is in, if any: its address and where it is. */
export function currentLink(editor: PlateEditor): { url: string; path: Path } | null {
  const entry = editor.api.above<TElement>({ match: (node) => typeOf(node) === "a" });
  if (entry === undefined) return null;
  const [node, path] = entry;
  return "url" in node && typeof node.url === "string" ? { url: node.url, path } : null;
}

/** Whether the selection is in a heading, where a link cannot go (a heading is plain text). */
export function inHeading(editor: PlateEditor): boolean {
  return selectedTextBlocks(editor).some(([node]) => /^h[123]$/.test(typeOf(node) ?? ""));
}

/** The addresses a link may point at: what the backend keeps (`link_destination`). */
export function isLinkAddress(address: string): boolean {
  const lower = address.trim().toLowerCase();
  return lower.startsWith("https://") || lower.startsWith("http://") || lower.startsWith("mailto:");
}

/**
 * Links the selected words to `url`, or changes the address of the link the caret is in. Called with
 * the selection the dialog was opened over, restored first.
 */
export function setLink(editor: PlateEditor, url: string) {
  const existing = currentLink(editor);
  if (existing !== null && editor.api.isCollapsed()) {
    editor.tf.setNodes({ url }, { at: existing.path });
    return;
  }
  editor.tf.withoutNormalizing(() => {
    editor.tf.unwrapNodes({ match: (node) => typeOf(node) === "a", split: true });
    editor.tf.wrapNodes({ type: "a", url, children: [] }, { split: true });
  });
}

/** Removes the link the caret or selection is in, keeping its words. */
export function removeLink(editor: PlateEditor) {
  const existing = currentLink(editor);
  if (existing !== null && editor.api.isCollapsed()) {
    editor.tf.unwrapNodes({ at: existing.path });
    return;
  }
  editor.tf.unwrapNodes({ match: (node) => typeOf(node) === "a", split: true });
}

/**
 * The block the caret is in, by its position (0-based) among the blocks the backend stores, and its
 * first words. Not the editor's own position: a list longer than the backend's bound is stored as
 * several lists (`content.ts`), so each block before it counts as many as it is stored as, and an item
 * of a long list names the stored list that holds it.
 */
export function caretBlock(editor: PlateEditor): { index: number; start: string } | null {
  const path = editor.selection?.anchor.path;
  const top = path?.[0];
  if (path === undefined || top === undefined || editor.children[top] === undefined) return null;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the editor's tree, kept to its shape by the normalizer.
  const value = editor.children as EditorValue;
  // The paragraph after a table or the like is not saved while it is empty, so it cannot be named.
  if (top === value.length - 1 && hasSpare(value)) return null;
  const storedAs = (node: TNode) =>
    isList(node) ? Math.max(1, Math.ceil(node.children.length / LIMITS.listItems)) : 1;
  let index = 0;
  for (const node of editor.children.slice(0, top)) index += storedAs(node);
  const block = editor.children[top];
  const item = path[1];
  if (block !== undefined && isList(block) && item !== undefined) {
    index += Math.floor(item / LIMITS.listItems);
  }
  return {
    index,
    start: editor.api
      .string(isList(block ?? {}) && item !== undefined ? [top, item] : [top])
      .trim(),
  };
}

export { isList as isListNode };
