import type { PlateEditor } from "platejs/react";
import type { KeyboardEvent } from "react";
import type { FormulaElement, MathElement } from "./content";
import { addParagraph, atClosedTop, currentFormula } from "./insert";
import { stepCell } from "./tables";
import { isComposing } from "../../lib/composing";

/**
 * The keys that move around what a document holds besides text (32-writer.md §4.9): Tab from cell to
 * cell, Enter on a formula to change it, Ctrl or ⌘ and Enter to write after a table or code, and the up
 * arrow to write above one that opens the document. Returns whether the key was handled.
 */
export function handleObjectKey(
  event: KeyboardEvent,
  editor: PlateEditor,
  actions: { editFormula: (element: FormulaElement | MathElement) => void },
): boolean {
  // A key that is choosing a word in an input method is not the editor's.
  if (isComposing(event) || event.altKey) return false;
  const mod = event.ctrlKey || event.metaKey;
  const handled = () => {
    event.preventDefault();
    return true;
  };
  if (event.key === "Tab" && !mod) {
    return stepCell(editor, event.shiftKey ? -1 : 1) ? handled() : false;
  }
  if (event.key === "Enter" && mod && !event.shiftKey) {
    return addParagraph(editor, "after") ? handled() : false;
  }
  if (mod || event.shiftKey) return false;
  if (event.key === "Enter") {
    const formula = currentFormula(editor);
    if (formula === null) return false;
    actions.editFormula(formula.element);
    return handled();
  }
  if (event.key === "ArrowUp" && atClosedTop(editor)) {
    return addParagraph(editor, "first") ? handled() : false;
  }
  return false;
}
