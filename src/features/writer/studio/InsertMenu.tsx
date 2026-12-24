import {
  BetweenHorizontalEnd,
  BetweenHorizontalStart,
  BetweenVerticalEnd,
  BetweenVerticalStart,
  BookOpenText,
  Code,
  Quote,
  Sigma,
  Table,
  Trash2,
} from "lucide-react";
import type { PlateEditor } from "platejs/react";
import {
  DropdownCheckboxItem,
  DropdownContent,
  DropdownItem,
  DropdownRadioGroup,
  DropdownRadioItem,
  DropdownSeparator,
  DropdownSub,
  DropdownSubTrigger,
} from "../../../components/dropdown";
import { CITATION_STYLES, type CitationStyle } from "../../library/api";
import { LIMITS } from "../content";
import { insertCode, insertTable } from "../insert";
import { type DocumentReferences, isCitationStyle } from "../references";
import { addColumn, addRow, removeColumn, removeRow, removeTable, toggleHeader } from "../tables";
import { useT } from "../words";

/** What the Insert menu asks of the document's area, beside what it does to the editor itself. */
export interface InsertActions {
  references: DocumentReferences;
  onFormula: () => void;
  onCite: () => void;
  onBibliography: () => void;
  onStyle: (style: CitationStyle) => void;
}

/** What can be put into the document (32-writer.md §4.9), the same rows in the menu and in the narrow one. */
export function InsertItems({
  editor,
  actions,
  inText,
}: {
  editor: PlateEditor;
  actions: InsertActions;
  /** The caret is in words a formula can stand among: not a heading's, nor code's. */
  inText: boolean;
}) {
  const t = useT();
  const { references } = actions;
  const cites = references.cited.length + references.listed.length > 0;
  return (
    <>
      <DropdownItem icon={<Table strokeWidth={2} />} onClick={() => insertTable(editor)}>
        {t("writer.insert.table")}
      </DropdownItem>
      <DropdownItem icon={<Sigma strokeWidth={2} />} disabled={!inText} onClick={actions.onFormula}>
        {t("writer.insert.formula")}
      </DropdownItem>
      <DropdownItem icon={<Code strokeWidth={2} />} onClick={() => insertCode(editor)}>
        {t("writer.insert.code")}
      </DropdownItem>
      <DropdownSeparator />
      <DropdownItem icon={<Quote strokeWidth={2} />} onClick={actions.onCite}>
        {t("writer.insert.cite")}
      </DropdownItem>
      <DropdownItem
        icon={<BookOpenText strokeWidth={2} />}
        disabled={references.hasBibliography}
        onClick={actions.onBibliography}
      >
        {t("writer.insert.bibliography")}
      </DropdownItem>
      {cites ? (
        <DropdownSub>
          <DropdownSubTrigger>{t("writer.insert.style")}</DropdownSubTrigger>
          <DropdownContent width="12rem">
            <DropdownRadioGroup
              value={references.style}
              onValueChange={(value: unknown) => {
                if (isCitationStyle(value)) actions.onStyle(value);
              }}
            >
              {CITATION_STYLES.map(({ id, name }) => (
                <DropdownRadioItem key={id} value={id}>
                  {name}
                </DropdownRadioItem>
              ))}
            </DropdownRadioGroup>
          </DropdownContent>
        </DropdownSub>
      ) : null}
    </>
  );
}

/** What can be done to the table the caret is in. */
export function TableItems({
  editor,
  table,
}: {
  editor: PlateEditor;
  table: { rows: number; columns: number; header: boolean };
}) {
  const t = useT();
  const rowsFull = table.rows >= LIMITS.tableRows;
  const columnsFull = table.columns >= LIMITS.tableColumns;
  return (
    <>
      <DropdownItem
        icon={<BetweenHorizontalEnd strokeWidth={2} />}
        disabled={rowsFull}
        onClick={() => addRow(editor, "above")}
      >
        {t("writer.table.rowAbove")}
      </DropdownItem>
      <DropdownItem
        icon={<BetweenHorizontalStart strokeWidth={2} />}
        disabled={rowsFull}
        onClick={() => addRow(editor, "below")}
      >
        {t("writer.table.rowBelow")}
      </DropdownItem>
      <DropdownItem
        icon={<BetweenVerticalEnd strokeWidth={2} className="eulen-icon-directional" />}
        disabled={columnsFull}
        onClick={() => addColumn(editor, "before")}
      >
        {t("writer.table.columnBefore")}
      </DropdownItem>
      <DropdownItem
        icon={<BetweenVerticalStart strokeWidth={2} className="eulen-icon-directional" />}
        disabled={columnsFull}
        onClick={() => addColumn(editor, "after")}
      >
        {t("writer.table.columnAfter")}
      </DropdownItem>
      <DropdownCheckboxItem checked={table.header} onCheckedChange={() => toggleHeader(editor)}>
        {t("writer.table.header")}
      </DropdownCheckboxItem>
      <DropdownSeparator />
      <DropdownItem onClick={() => removeRow(editor)}>{t("writer.table.removeRow")}</DropdownItem>
      <DropdownItem onClick={() => removeColumn(editor)}>
        {t("writer.table.removeColumn")}
      </DropdownItem>
      <DropdownItem icon={<Trash2 strokeWidth={2} />} onClick={() => removeTable(editor)}>
        {t("writer.table.remove")}
      </DropdownItem>
    </>
  );
}
