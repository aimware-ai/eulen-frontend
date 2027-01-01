import {
  type Descendant,
  NodeApi,
  type Path,
  type Point,
  RangeApi,
  type TElement,
  type TNode,
  type TRange,
} from "platejs";
import { createPlatePlugin, type PlateEditor } from "platejs/react";
import { ENDS_CLOSED, isInline } from "./content";

/**
 * A table's cells and a block of code, which keep what is typed in them to themselves (32-writer.md
 * §5.7): Enter is a line inside them, Backspace at their start joins nothing to what is before, what is
 * pasted arrives as text and never as blocks, and deleting across several cells empties them without
 * taking the table apart.
 */

export function typeOf(node: TNode): string | undefined {
  return "type" in node && typeof node.type === "string" ? node.type : undefined;
}

/** The blocks that hold text directly. */
const HOLDERS = new Set(["p", "h1", "h2", "h3", "li", "td", "code"]);
const CLOSED = new Set(["td", "code"]);

/** The cell or the code the point is in, if any. */
export function closedAt(editor: PlateEditor, at?: Point | Path): [TElement, Path] | null {
  if (at === undefined && editor.selection === null) return null;
  return (
    editor.api.above<TElement>({
      ...(at === undefined ? {} : { at }),
      match: (node) => CLOSED.has(typeOf(node) ?? ""),
    }) ?? null
  );
}

function sameHolder(editor: PlateEditor, selection: TRange): boolean {
  const from = closedAt(editor, selection.anchor);
  const to = closedAt(editor, selection.focus);
  if (from === null && to === null) return true;
  return from !== null && to !== null && from[1].join() === to[1].join();
}

/** Whether the selection starts or ends inside a cell or code, and reaches out of it. */
function reachesOut(editor: PlateEditor): boolean {
  const { selection } = editor;
  return selection !== null && RangeApi.isExpanded(selection) && !sameHolder(editor, selection);
}

/** Empties what the selection covers, block by block, and leaves the caret where it started. */
function clearAcross(editor: PlateEditor, selection: TRange) {
  const [start, end] = RangeApi.edges(selection);
  const first = start.path[0] ?? 0;
  const last = end.path[0] ?? first;
  editor.tf.withoutNormalizing(() => {
    const holders = Array.from(
      editor.api.nodes<TElement>({
        at: { anchor: start, focus: end },
        match: (node) => HOLDERS.has(typeOf(node) ?? ""),
        mode: "lowest",
      }),
    ).filter(([, path]) => path[0] === first || path[0] === last);
    for (const [, path] of holders.toReversed()) {
      const whole = editor.api.range(path);
      if (whole === undefined) continue;
      const covered = RangeApi.intersection({ anchor: start, focus: end }, whole);
      if (covered !== null && covered !== undefined && RangeApi.isExpanded(covered)) {
        editor.tf.delete({ at: covered });
      }
    }
    for (let index = last - 1; index > first; index -= 1) editor.tf.removeNodes({ at: [index] });
    editor.tf.select(start);
  });
}

/** Content as one line of inline nodes: each block after the first starts a new line. */
export function asInline(nodes: readonly Descendant[]): Descendant[] {
  const lines: Descendant[] = [];
  const visit = (node: Descendant) => {
    const type = typeOf(node);
    if (!("children" in node) || (type !== undefined && isInline(type))) {
      lines.push(node);
      return;
    }
    const children = Array.isArray(node.children) ? node.children : [];
    // One with no type is another editor's paragraph.
    if ((type === undefined || HOLDERS.has(type)) && lines.length > 0) lines.push({ text: "\n" });
    for (const child of children) visit(child);
  };
  for (const node of nodes) visit(node);
  return lines;
}

/** The top-level block beside the one the caret is in, where it is a table or code. */
function closedBeside(editor: PlateEditor, step: -1 | 1): number | null {
  const top = editor.selection?.anchor.path[0];
  if (top === undefined) return null;
  const beside = editor.children[top + step];
  const type = beside === undefined ? undefined : typeOf(beside);
  return type === "table" || type === "code" ? top + step : null;
}

export const ClosedPlugin = createPlatePlugin({ key: "writerClosed" }).overrideEditor(
  ({ editor, tf }) => {
    const { deleteBackward, deleteForward, deleteFragment, insertBreak, insertText } = tf;
    const { insertFragment, insertSoftBreak, insertTextData } = tf;
    const newline = (otherwise: () => void) => {
      if (reachesOut(editor)) editor.tf.deleteFragment();
      if (closedAt(editor) === null) otherwise();
      else editor.tf.insertText("\n");
    };
    /** Backspace (`-1`) or Delete (`1`) at the edge of a block, where joining would mix two blocks. */
    const atEdge = (step: -1 | 1): boolean => {
      const { selection } = editor;
      if (selection === null || RangeApi.isExpanded(selection)) return false;
      const point = selection.anchor;
      const isEdge = (path: Path) =>
        step === -1 ? editor.api.isStart(point, path) : editor.api.isEnd(point, path);
      const inside = closedAt(editor);
      if (inside !== null) {
        const [node, path] = inside;
        if (!isEdge(path)) return false;
        // Backspace in empty code makes it a paragraph again, as it does in an empty list item.
        if (step === -1 && typeOf(node) === "code" && NodeApi.string(node) === "") {
          editor.tf.unsetNodes("language", { at: path });
          editor.tf.setNodes({ type: "p" }, { at: path });
        }
        return true;
      }
      const top = point.path[0];
      const beside = closedBeside(editor, step);
      if (top === undefined || beside === null || !isEdge([top])) return false;
      const empty = editor.api.string([top]) === "" && editor.api.isEmpty([top]);
      const target = step === -1 ? editor.api.end([beside]) : editor.api.start([beside]);
      if (target !== undefined) editor.tf.select(target);
      if (empty) editor.tf.removeNodes({ at: [top] });
      return true;
    };
    return {
      transforms: {
        insertBreak: () => newline(insertBreak),
        insertSoftBreak: () => newline(insertSoftBreak),
        insertText(text, options) {
          if (options?.at === undefined && reachesOut(editor)) editor.tf.deleteFragment();
          insertText(text, options);
        },
        deleteBackward(unit) {
          if (!atEdge(-1)) deleteBackward(unit);
        },
        deleteForward(unit) {
          if (!atEdge(1)) deleteForward(unit);
        },
        deleteFragment(options) {
          const { selection } = editor;
          if (selection !== null && reachesOut(editor)) clearAcross(editor, selection);
          else deleteFragment(options);
        },
        insertFragment(fragment, options) {
          if (reachesOut(editor)) editor.tf.deleteFragment();
          const inside = closedAt(editor);
          if (inside === null) {
            insertFragment(fragment, options);
            return;
          }
          const inline = asInline(fragment);
          if (typeOf(inside[0]) === "code") {
            editor.tf.insertText(inline.map((node) => NodeApi.string(node)).join(""));
            return;
          }
          if (inline.length > 0) editor.tf.insertNodes(inline, { select: true });
        },
        insertTextData(data) {
          if (closedAt(editor) === null) return insertTextData(data);
          const text = data.getData("text/plain");
          if (text === "") return false;
          editor.tf.insertText(text.replace(/\r\n?/g, "\n"));
          return true;
        },
      },
    };
  },
);

/** Whether the document ends in a block nothing can be typed after. */
export function endsClosed(editor: PlateEditor): boolean {
  const last = editor.children.at(-1);
  return last !== undefined && ENDS_CLOSED.has(typeOf(last) ?? "");
}
