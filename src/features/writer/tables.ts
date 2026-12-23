import type { Path, TElement } from "platejs";
import type { PlateEditor } from "platejs/react";
import { typeOf } from "./closed";
import { type CellElement, LIMITS, type RowElement, type TableElement } from "./content";

/**
 * Editing a table (32-writer.md §5.7): rows and columns added and removed around the cell the caret is
 * in, and Tab from cell to cell. Every row always has the same number of cells, which is what the
 * backend stores.
 */

export interface TablePlace {
  table: TElement;
  path: Path;
  row: number;
  column: number;
  rows: number;
  columns: number;
  header: boolean;
}

/** The cell the caret is in, by its place in its table; null outside a table. */
export function tablePlace(editor: PlateEditor): TablePlace | null {
  if (editor.selection === null) return null;
  const entry = editor.api.above<TElement>({ match: (node) => typeOf(node) === "table" });
  if (entry === undefined) return null;
  const [table, path] = entry;
  const row = editor.selection.anchor.path[path.length];
  const column = editor.selection.anchor.path[path.length + 1];
  if (row === undefined || column === undefined) return null;
  const first = table.children[0];
  return {
    table,
    path,
    row,
    column,
    rows: table.children.length,
    columns:
      first !== undefined && "children" in first && Array.isArray(first.children)
        ? first.children.length
        : 0,
    header: table["header"] !== false,
  };
}

const cell = (): CellElement => ({ type: "td", children: [{ text: "" }] });
const row = (columns: number): RowElement => ({
  type: "tr",
  children: Array.from({ length: columns }, cell),
});

/** A new table: three columns, a header row and two rows under it. */
export function newTable(): TableElement {
  return { type: "table", header: true, children: [row(3), row(3), row(3)] };
}

function goTo(editor: PlateEditor, path: Path) {
  const start = editor.api.start(path);
  if (start !== undefined) editor.tf.select(start);
  editor.tf.focus();
}

export function addRow(editor: PlateEditor, side: "above" | "below") {
  const place = tablePlace(editor);
  if (place === null || place.rows >= LIMITS.tableRows) return;
  const at = [...place.path, side === "above" ? place.row : place.row + 1];
  editor.tf.insertNodes(row(place.columns), { at });
  goTo(editor, [...at, place.column]);
}

export function addColumn(editor: PlateEditor, side: "before" | "after") {
  const place = tablePlace(editor);
  if (place === null || place.columns >= LIMITS.tableColumns) return;
  const column = side === "before" ? place.column : place.column + 1;
  editor.tf.withoutNormalizing(() => {
    for (let index = 0; index < place.rows; index += 1) {
      editor.tf.insertNodes(cell(), { at: [...place.path, index, column] });
    }
  });
  goTo(editor, [...place.path, place.row, column]);
}

/** Removes the caret's row; a table's last row takes the table with it. */
export function removeRow(editor: PlateEditor) {
  const place = tablePlace(editor);
  if (place === null) return;
  if (place.rows === 1) {
    removeTable(editor);
    return;
  }
  editor.tf.removeNodes({ at: [...place.path, place.row] });
  goTo(editor, [...place.path, Math.min(place.row, place.rows - 2), place.column]);
}

/** Removes the caret's column; a table's last column takes the table with it. */
export function removeColumn(editor: PlateEditor) {
  const place = tablePlace(editor);
  if (place === null) return;
  if (place.columns === 1) {
    removeTable(editor);
    return;
  }
  editor.tf.withoutNormalizing(() => {
    for (let index = 0; index < place.rows; index += 1) {
      editor.tf.removeNodes({ at: [...place.path, index, place.column] });
    }
  });
  goTo(editor, [...place.path, place.row, Math.min(place.column, place.columns - 2)]);
}

export function toggleHeader(editor: PlateEditor) {
  const place = tablePlace(editor);
  if (place === null) return;
  editor.tf.setNodes({ header: !place.header }, { at: place.path });
  editor.tf.focus();
}

export function removeTable(editor: PlateEditor) {
  const place = tablePlace(editor);
  if (place === null) return;
  editor.tf.removeNodes({ at: place.path });
  goTo(editor, [Math.min(place.path[0] ?? 0, editor.children.length - 1)]);
}

/**
 * Moves to the next cell, or the one before. False past the last and the first, where Tab is left to the
 * page, so the keyboard is never held inside a table (WCAG 2.1.2).
 */
export function stepCell(editor: PlateEditor, step: 1 | -1): boolean {
  const place = tablePlace(editor);
  if (place === null) return false;
  const next = place.row * place.columns + place.column + step;
  if (next < 0 || next >= place.rows * place.columns) return false;
  goTo(editor, [...place.path, Math.floor(next / place.columns), next % place.columns]);
  return true;
}
